import "server-only";
import { cache } from "react";
import { sql, tx, type Row, type Sql } from "./db";
import { EMPTY_SETTINGS, type Enquiry, type EnquiryType, type Product, type Settings } from "./types";

/* Products, stock, photos, enquiries and settings. Orders are in lib/orders.ts. */
export const iso = (d: unknown) => (d ? new Date(d as string).toISOString() : null);

const PRODUCT = `select p.*, coalesce((select json_agg(json_build_object('size', v.size, 'stock', v.stock) order by v.pos, v.id) from variants v where v.product_id = p.id), '[]') as variants from products p`;
function product(r: Row): Product {
  const variants = r.variants as Product["variants"];
  return {
    id: r.id, slug: r.slug, name: r.name, nameHi: r.name_hi, category: r.category, description: r.description, mrp: r.mrp, price: r.price,
    variants, stock: variants.reduce((n, v) => n + v.stock, 0), sizes: variants.map((v) => v.size).filter(Boolean),
    photos: r.photos, madeBy: r.made_by, importer: r.importer, origin: r.origin, bestBefore: r.best_before, netQuantity: r.net_quantity, ingredients: r.ingredients, food: r.food, hsn: r.hsn, gstRate: r.gst_rate,
    model: r.model ?? undefined, live: r.live, sample: r.sample, createdAt: iso(r.created_at)!, updatedAt: iso(r.updated_at)!,
  };
}

export async function listProducts(opts: { onlyLive?: boolean } = {}) {
  return (await sql(`${PRODUCT} ${opts.onlyLive ? "where p.live" : ""} order by p.created_at desc`)).map(product);
}
export async function getProduct(id: string) {
  return (await sql(`${PRODUCT} where p.id = $1`, [id])).map(product)[0] ?? null;
}
export async function getLiveProductBySlug(slug: string) {
  return (await sql(`${PRODUCT} where p.slug = $1 and p.live`, [slug])).map(product)[0] ?? null;
}

/*
  When a price was cut in the last 30 days, the lowest price of the 30 days before the cut.
  Shown beside the new price: Consumer Protection (E-Commerce) Rules, as amended from 1 January 2027.
*/
export async function priorPrice(productId: string, price: number): Promise<number | null> {
  const log = await sql<{ price: number; at: string }>("select price, at from price_log where product_id = $1 order by at desc, id desc limit 200", [productId]);
  if (log.length < 2 || log[0].price !== price || log[1].price <= price) return null;
  const cut = new Date(log[0].at).getTime();
  if (Date.now() - cut > 30 * 86400_000) return null;
  let low = log[1].price;
  for (const [i, l] of log.slice(1).entries()) {
    const heldUntil = new Date(log[i].at).getTime();
    if (heldUntil < cut - 30 * 86400_000) break;
    low = Math.min(low, l.price);
  }
  return low;
}

function slugify(text: string) {
  return text.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "product";
}

export type ProductInput = Omit<Product, "id" | "slug" | "createdAt" | "updatedAt" | "stock" | "sizes" | "model" | "sample">;

export function saveProduct(p: ProductInput, id?: string) {
  return tx(async (q) => {
    const values = [p.name, p.nameHi, p.category, p.description, p.mrp, p.price, p.madeBy, p.importer, p.origin, p.bestBefore, p.hsn, p.gstRate, p.photos, p.live, p.netQuantity, p.ingredients, p.food];
    let key = id, before: number | null = null;
    if (key) {
      const [old] = await q<{ price: number }>("select price from products where id = $1 for update", [key]);
      if (!old) return null;
      before = old.price;
      await q(`update products set name=$1, name_hi=$2, category=$3, description=$4, mrp=$5, price=$6, made_by=$7, importer=$8, origin=$9, best_before=$10, hsn=$11, gst_rate=$12, photos=$13, live=$14, net_quantity=$15, ingredients=$16, food=$17, sample=false, updated_at=now() where id=$18`, [...values, key]);
    } else {
      key = crypto.randomUUID();
      const base = slugify(p.name);
      const taken = new Set((await q<{ slug: string }>("select slug from products where slug like $1", [`${base}%`])).map((r) => r.slug));
      let slug = base;
      for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
      await q(`insert into products (name, name_hi, category, description, mrp, price, made_by, importer, origin, best_before, hsn, gst_rate, photos, live, net_quantity, ingredients, food, id, slug) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`, [...values, key, slug]);
    }
    if (before !== p.price) await q("insert into price_log (product_id, price) values ($1, $2)", [key, p.price]);

    const had = new Map((await q<{ size: string; stock: number }>("select size, stock from variants where product_id = $1 for update", [key])).map((v) => [v.size, v.stock]));
    for (const [i, v] of p.variants.entries()) {
      await q("insert into variants (product_id, size, stock, pos) values ($1,$2,$3,$4) on conflict (product_id, size) do update set stock = excluded.stock, pos = excluded.pos", [key, v.size, v.stock, i]);
      const change = v.stock - (had.get(v.size) ?? 0);
      if (change) await q("insert into stock_moves (product_id, size, change, reason) values ($1,$2,$3,$4)", [key, v.size, change, id ? "Edited in admin" : "First stock"]);
      had.delete(v.size);
    }
    for (const [size, stock] of had) {
      await q("delete from variants where product_id = $1 and size = $2", [key, size]);
      await q("delete from bag_items where product_id = $1 and size = $2", [key, size]);
      if (stock) await q("insert into stock_moves (product_id, size, change, reason) values ($1,$2,$3,'Size removed')", [key, size, -stock]);
    }
    return key;
  });
}

export function setStock(productId: string, size: string, stock: number) {
  return tx(async (q) => {
    const [v] = await q<{ stock: number }>("select stock from variants where product_id = $1 and size = $2 for update", [productId, size]);
    if (!v || v.stock === stock) return;
    await q("update variants set stock = $3 where product_id = $1 and size = $2", [productId, size, stock]);
    await q("insert into stock_moves (product_id, size, change, reason) values ($1,$2,$3,'Counted in admin')", [productId, size, stock - v.stock]);
  });
}
export async function stockMoves(productId: string) {
  return (await sql("select size, change, reason, at from stock_moves where product_id = $1 order by at desc, id desc limit 30", [productId]))
    .map((r) => ({ size: r.size as string, change: r.change as number, reason: r.reason as string, at: iso(r.at)! }));
}

export async function setProductLive(id: string, live: boolean) {
  await sql("update products set live = $2, updated_at = now() where id = $1", [id, live]);
}

/* A photo that an old order shows is kept, so the order still looks right. */
async function dropPhotos(q: Sql, files: string[]) {
  if (files.length) await q("delete from photos where name = any($1) and name not in (select photo from order_items where photo is not null)", [files]);
}
export const removePhotos = (files: string[]) => dropPhotos(sql, files);
export async function addPhotos(files: { name: string; data: Buffer }[]) {
  for (const f of files) await sql("insert into photos (name, data) values ($1, $2)", [f.name, f.data]);
}
export async function getPhoto(name: string) {
  return (await sql<{ data: Uint8Array }>("select data from photos where name = $1", [name]))[0]?.data ?? null;
}

export function removeProduct(id: string) {
  return tx(async (q) => {
    const [r] = await q<{ photos: string[] }>("delete from products where id = $1 returning photos", [id]);
    if (r) await dropPhotos(q, r.photos);
  });
}
export function removeSamples() {
  return tx(async (q) => {
    const gone = await q<{ photos: string[] }>("delete from products where sample returning photos");
    await dropPhotos(q, gone.flatMap((r) => r.photos));
  });
}

const enquiry = (r: Row): Enquiry => ({
  id: r.id, type: r.type, no: r.no ?? "", name: r.name, phone: r.phone, city: r.city, message: r.message, product: r.product, orderNo: r.order_no, reply: r.reply,
  acknowledgedAt: iso(r.acknowledged_at), done: Boolean(r.done_at), createdAt: iso(r.created_at)!,
});
export async function listEnquiries() {
  return (await sql("select * from enquiries order by done_at is not null, created_at desc limit 500")).map(enquiry);
}
export function addEnquiry(e: { type: EnquiryType; name: string; phone: string; city: string; message: string; product: string; orderNo: string }) {
  return tx(async (q) => {
    const no = e.type === "complaint" ? `C${await nextNumber(q, "complaint")}` : null;
    const [r] = await q("insert into enquiries (id, type, no, name, phone, city, message, product, order_no) values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning *",
      [crypto.randomUUID(), e.type, no, e.name, e.phone, e.city, e.message, e.product, e.orderNo]);
    return enquiry(r);
  });
}
/** Complaints are kept as a record and cannot be deleted. Returns false for one. */
export async function removeEnquiry(id: string) {
  return (await sql("delete from enquiries where id = $1 and type <> 'complaint' returning id", [id])).length > 0;
}
export async function setEnquiryDone(id: string, done: boolean, reply?: string) {
  await sql("update enquiries set done_at = case when $2 then now() else null end, acknowledged_at = case when $2 then coalesce(acknowledged_at, now()) else acknowledged_at end, reply = coalesce($3, reply) where id = $1", [id, done, reply ?? null]);
}
export async function acknowledge(id: string) {
  await sql("update enquiries set acknowledged_at = coalesce(acknowledged_at, now()) where id = $1", [id]);
}

export async function nextNumber(q: Sql, name: "order" | "invoice" | "complaint") {
  return (await q<{ n: number }>("update counters set n = n + 1 where name = $1 returning n", [name]))[0].n;
}

const readSettings = cache(() => settingsFrom(sql));
export const getSettings = (q?: Sql) => (q ? settingsFrom(q) : readSettings());
async function settingsFrom(q: Sql): Promise<Settings> {
  const saved = Object.fromEntries((await q<{ key: string; value: string }>("select key, value from settings")).map((r) => [r.key, r.value]));
  return { ...EMPTY_SETTINGS, ...saved };
}
export async function saveSettings(next: Partial<Settings>) {
  const rows = Object.entries(next);
  await sql("insert into settings (key, value) select * from unnest($1::text[], $2::text[]) on conflict (key) do update set value = excluded.value",
    [rows.map(([k]) => k), rows.map(([, v]) => String(v))]);
}

/** True while `key` was used fewer than `max` times in the last `minutes`. Counts this use. */
export async function allow(key: string, max: number, minutes: number) {
  await sql("delete from tries where at < now() - interval '1 day'");
  const [{ n }] = await sql<{ n: number }>("select count(*)::int as n from tries where key = $1 and at > now() - make_interval(mins => $2::int)", [key, minutes]);
  if (n >= max) return false;
  await sql("insert into tries (key) values ($1)", [key]);
  return true;
}
