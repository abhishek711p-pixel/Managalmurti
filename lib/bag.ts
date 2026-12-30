import "server-only";
import { currentCustomer } from "./customers";
import { sql, type Sql } from "./db";
import { paiseOr } from "./format";
import { balances, rules, share } from "./network";
import { getSettings, iso } from "./store";
import { MAX_QTY, type Coupon, type PayMethod, type Settings } from "./types";

export type BagLine = {
  productId: string; slug: string; name: string; nameHi: string; category: string; size: string; qty: number; stock: number;
  price: number; mrp: number; photo: string | null; hsn: string; gstRate: number | null; ok: boolean;
};
export type CouponProblem = "unknown" | "ended" | "used" | "minimum";
export type Quote = {
  lines: BagLine[]; count: number; ok: boolean; mrpTotal: number; subtotal: number; discount: number; coupon: string | null;
  couponProblem: CouponProblem | null; couponMin: number; delivery: number; freeAbove: number; codFee: number; codAllowed: boolean; total: number;
  /** member price cut, wallet money used for this order, and the amount commission is paid on */
  memberOff: number; memberPct: number; useWallet: boolean; wallet: number; walletUse: number; base: number;
};

/** The bag belongs to the customer, so it is the same on every phone and computer. Nobody signed in, no bag. */
export async function bagId(create = false): Promise<string | null> {
  const customer = await currentCustomer();
  if (!customer) return null;
  const [b] = await sql<{ id: string }>("select id from bags where customer_id = $1", [customer.id]);
  if (b || !create) return b?.id ?? null;
  return (await sql<{ id: string }>("insert into bags (id, customer_id) values ($1, $2) on conflict (customer_id) do update set updated_at = now() returning id", [crypto.randomUUID(), customer.id]))[0].id;
}

export async function bagCount() {
  const id = await bagId();
  if (!id) return 0;
  return (await sql<{ n: number }>("select coalesce(sum(i.qty), 0)::int as n from bag_items i join products p on p.id = i.product_id where i.bag_id = $1 and p.live", [id]))[0].n;
}

/** Adds to what is there, or sets the exact number. Returns how many are in the bag, or why not. */
export async function putInBag(productId: string, size: string, qty: number, exact = false): Promise<{ qty: number; short: boolean } | null> {
  const [v] = await sql<{ stock: number }>("select v.stock from variants v join products p on p.id = v.product_id where v.product_id = $1 and v.size = $2 and p.live", [productId, size]);
  if (!v) return null;
  const id = await bagId(true);
  if (!id) return null;
  const [had] = await sql<{ qty: number }>("select qty from bag_items where bag_id = $1 and product_id = $2 and size = $3", [id, productId, size]);
  const want = exact ? qty : (had?.qty ?? 0) + qty;
  const give = Math.min(want, v.stock, MAX_QTY);
  if (give < 1) return { qty: 0, short: true };
  await sql(`insert into bag_items (bag_id, product_id, size, qty) values ($1,$2,$3,$4) on conflict (bag_id, product_id, size) do update set qty = excluded.qty`, [id, productId, size, give]);
  await sql("update bags set updated_at = now() where id = $1", [id]);
  return { qty: give, short: give < want };
}
export async function takeFromBag(productId: string, size: string) {
  const id = await bagId();
  if (id) await sql("delete from bag_items where bag_id = $1 and product_id = $2 and size = $3", [id, productId, size]);
}
export async function setUseWallet(on: boolean) {
  const id = await bagId(true);
  if (id) await sql("update bags set use_wallet = $2 where id = $1", [id, on]);
}
export async function setBagCoupon(code: string | null) {
  const id = await bagId(true);
  if (id) await sql("update bags set coupon = $2 where id = $1", [id, code]);
}

export const COUPON = `select c.*, (select count(*)::int from orders o where o.coupon = c.code and o.status <> 'cancelled') as used from coupons c`;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const coupon = (r: any): Coupon => ({ code: r.code, kind: r.kind, value: r.value, minTotal: r.min_total, maxOff: r.max_off, endsAt: iso(r.ends_at), maxUses: r.max_uses, perPhone: r.per_phone, live: r.live, used: r.used });

async function couponOff(q: Sql, code: string, subtotal: number, phone?: string): Promise<{ off: number } | { problem: CouponProblem; min?: number }> {
  const [r] = await q(`${COUPON} where c.code = $1`, [code]);
  if (!r?.live) return { problem: "unknown" };
  const c = coupon(r);
  if (c.endsAt && new Date(c.endsAt).getTime() < Date.now()) return { problem: "ended" };
  if (c.maxUses !== null && c.used >= c.maxUses) return { problem: "used" };
  if (c.perPhone !== null && phone) {
    const [{ n }] = await q<{ n: number }>("select count(*)::int as n from orders where coupon = $1 and phone = $2 and status <> 'cancelled'", [code, phone]);
    if (n >= c.perPhone) return { problem: "used" };
  }
  if (subtotal < c.minTotal) return { problem: "minimum", min: c.minTotal };
  const off = c.kind === "flat" ? c.value : Math.floor((subtotal * c.value) / 100 / 100) * 100;
  return { off: Math.min(off, c.maxOff ?? off, subtotal) };
}

/** Works out every amount from the database. Nothing the browser sends is trusted for prices. */
export async function quote(q: Sql, id: string | null, pay: PayMethod | null, s: Settings, phone?: string): Promise<Quote> {
  const rows = id ? await q(
    `select i.product_id, i.size, i.qty, v.stock, p.slug, p.name, p.name_hi, p.category, p.price, p.mrp, p.photos, p.hsn, p.gst_rate
     from bag_items i join products p on p.id = i.product_id join variants v on v.product_id = i.product_id and v.size = i.size
     where i.bag_id = $1 and p.live order by i.added_at, i.product_id`, [id]) : [];
  const lines: BagLine[] = rows.map((r) => ({
    productId: r.product_id, slug: r.slug, name: r.name, nameHi: r.name_hi, category: r.category, size: r.size, qty: r.qty, stock: r.stock,
    price: r.price, mrp: r.mrp, photo: r.photos[0] ?? null, hsn: r.hsn, gstRate: r.gst_rate, ok: r.stock >= r.qty,
  }));
  const good = lines.filter((l) => l.stock > 0);
  const subtotal = good.reduce((n, l) => n + l.price * l.qty, 0);
  const mrpTotal = good.reduce((n, l) => n + l.mrp * l.qty, 0);
  const code = id ? (await q<{ coupon: string | null }>("select coupon from bags where id = $1", [id]))[0]?.coupon ?? null : null;
  const cut = code && subtotal ? await couponOff(q, code, subtotal, phone) : null;
  const discount = cut && "off" in cut ? cut.off : 0;
  /* a member who joined with someone's code gets the member price; their own spending wallet can pay */
  const r = rules(s);
  const [who] = id ? await q<{ customer_id: string | null; use_wallet: boolean; sponsor_id: string | null }>(
    "select b.customer_id, b.use_wallet, c.sponsor_id from bags b left join customers c on c.id = b.customer_id where b.id = $1", [id]) : [];
  const memberPct = r.on && who?.sponsor_id ? r.memberOff : 0;
  const memberOff = memberPct ? share(subtotal - discount, r.memberOffBp) : 0;
  const after = subtotal - discount - memberOff;
  const freeAbove = paiseOr(s.freeAbove, 0);
  const delivery = !subtotal || (freeAbove > 0 && after >= freeAbove) ? 0 : paiseOr(s.deliveryCharge, 0);
  const limit = paiseOr(s.codLimit, 0);
  const codAllowed = s.codOn === "yes" && (!limit || after + delivery <= limit);
  const codFee = subtotal && codAllowed ? paiseOr(s.codFee, 0) : 0;
  const wallet = who?.customer_id ? Math.max(0, (await balances(who.customer_id, q)).spend) : 0;
  const useWallet = Boolean(who?.use_wallet) && wallet > 0;
  const walletUse = useWallet ? Math.min(wallet, after + delivery) : 0;
  return {
    memberOff, memberPct, useWallet, wallet, walletUse, base: after,
    lines, count: lines.reduce((n, l) => n + l.qty, 0), ok: lines.length > 0 && lines.every((l) => l.ok), mrpTotal, subtotal, discount, coupon: code,
    couponProblem: cut && "problem" in cut ? cut.problem : null, couponMin: cut && "min" in cut ? cut.min ?? 0 : 0,
    delivery, freeAbove, codFee, codAllowed, total: after + delivery - walletUse + (pay === "cod" ? codFee : 0),
  };
}
export const myQuote = async (pay: PayMethod | null = null) => quote(sql, await bagId(), pay, await getSettings());

/** Empty setting means everywhere. Otherwise a list of PIN codes or their first digits. */
export function delivers(pin: string, s: Settings) {
  const list = s.pins.split(/[\s,]+/).filter((p) => /^\d{1,6}$/.test(p));
  return /^[1-9]\d{5}$/.test(pin) && (!list.length || list.some((p) => pin.startsWith(p)));
}
