import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { Sql } from "./db";

type OldProduct = {
  id: string; slug: string; name: string; nameHi: string; category: string; description: string; mrp: number; price: number; stock: number;
  sizes: string[]; photos: string[]; madeBy: string; origin: string; live: boolean; model?: string; sample?: boolean; netQuantity?: string; ingredients?: string; food?: string; createdAt: string; updatedAt: string;
};
type OldEnquiry = { id: string; type: string; name: string; phone: string; city: string; message: string; product: string; done: boolean; createdAt: string };

const at = (...parts: string[]) => path.join(/* turbopackIgnore: true */ process.cwd(), ...parts);
const json = async <T,>(file: string): Promise<T | null> => {
  try { return JSON.parse(await fs.readFile(/* turbopackIgnore: true */ at(file), "utf8")) as T; }
  catch (e) { if ((e as NodeJS.ErrnoException).code === "ENOENT") return null; throw e; }
};

/* Runs once, on an empty database: brings over the earlier data/*.json files, or the sample products. */
export async function firstFill(sql: Sql) {
  const old = await json<OldProduct[]>("data/products.json");
  /* a folder that still holds nothing but the first samples gets the newer, fuller set */
  const mine = old?.length && old.every((p) => p.sample) ? null : old;
  const products = mine ?? (await json<OldProduct[]>("samples/products.json")) ?? [];
  const folder = at(mine ? "data/uploads" : "samples/photos");

  for (const p of products) {
    const photos: string[] = [];
    for (const f of p.photos) {
      try {
        await sql("insert into photos (name, data) values ($1, $2) on conflict do nothing", [f, await fs.readFile(/* turbopackIgnore: true */ `${folder}/${path.basename(f)}`)]);
        photos.push(f);
      } catch (e) { if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e; }
    }
    const price = Math.round(p.price * 100);
    await sql(
      `insert into products (id, slug, name, name_hi, category, description, mrp, price, made_by, origin, photos, model, live, sample, created_at, updated_at, net_quantity, ingredients, food)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,
      [p.id, p.slug, p.name, p.nameHi, p.category, p.description, Math.round(p.mrp * 100), price, p.madeBy, p.origin, photos, p.model ?? null, p.live, p.sample ?? false, p.createdAt, p.updatedAt, p.netQuantity ?? "", p.ingredients ?? "", p.food ?? ""]);
    await sql("insert into price_log (product_id, price, at) values ($1, $2, $3)", [p.id, price, p.createdAt]);
    /* the old files had one number for all sizes, so it is shared out evenly */
    const sizes = p.sizes.length ? p.sizes : [""];
    for (const [i, size] of sizes.entries()) {
      const stock = Math.floor(p.stock / sizes.length) + (i < p.stock % sizes.length ? 1 : 0);
      await sql("insert into variants (product_id, size, stock, pos) values ($1, $2, $3, $4)", [p.id, size, stock, i]);
    }
  }
  for (const e of (await json<OldEnquiry[]>("data/enquiries.json")) ?? []) {
    await sql("insert into enquiries (id, type, name, phone, city, message, product, done_at, created_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)",
      [e.id, e.type, e.name, e.phone, e.city, e.message, e.product, e.done ? e.createdAt : null, e.createdAt]);
  }
  for (const [key, value] of Object.entries((await json<Record<string, string>>("data/settings.json")) ?? {})) {
    await sql("insert into settings (key, value) values ($1, $2)", [key, String(value)]);
  }
}
