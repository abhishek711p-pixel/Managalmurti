import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { sql, type Row } from "./db";
import type { Address } from "./types";

const COOKIE = "mm_user";
const DAYS = 30;
/** `phone` is only ever a number the customer proved with a code. It is empty after a Google login. */
export type Customer = { id: string; name: string; phone: string | null; email: string; version: number; joined: string; google: boolean };
const COLS = "id, name, phone, email, version, created_at::text as joined, google_id is not null as google";

export const cookieOptions = (maxAge: number) => ({
  httpOnly: true, sameSite: "lax" as const, path: "/", maxAge,
  secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1",
});
/** The address of this website, as the visitor sees it. */
export async function siteUrl() {
  const h = await headers();
  return process.env.SITE_URL?.replace(/\/$/, "") || `${h.get("x-forwarded-proto")?.split(",")[0] ?? "http"}://${h.get("host")}`;
}
export async function visitor() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "local";
}

export const mac = (text: string) => {
  const secret = process.env.SESSION_SECRET ?? "";
  if (secret.length < 24) throw new Error("Set SESSION_SECRET (24 characters or more) in .env.local");
  return createHmac("sha256", `${secret}:customer`).update(text).digest("base64url");
};
export const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

export async function signIn(c: { id: string; version: number }) {
  const text = `${c.id}.${c.version}.${Date.now() + DAYS * 86400_000}`;
  (await cookies()).set(COOKIE, `${text}.${mac(text)}`, cookieOptions(DAYS * 86400));
}
export async function signOut() { (await cookies()).delete(COOKIE); }

/* asked for many times while one page is made, read from the database once */
export const currentCustomer = cache(async (): Promise<Customer | null> => {
  const [id, version, exp, sign] = ((await cookies()).get(COOKIE)?.value ?? "").split(".");
  if (!sign || !(Number(exp) > Date.now()) || !same(sign, mac(`${id}.${version}.${exp}`))) return null;
  return (await sql<Customer>(`select ${COLS} from customers where id = $1 and version = $2`, [id, Number(version)]))[0] ?? null;
});

/** The account of this number, made on the first login. Call it only after the code was right. */
export async function customerByPhone(phone: string) {
  const [c] = await sql<Customer>(`insert into customers (id, name, phone) values ($1, '', $2) on conflict (phone) do update set phone = excluded.phone returning ${COLS}`, [crypto.randomUUID(), phone]);
  await ownOrders(c.id, phone);
  return c;
}
export async function customerByGoogle(g: { id: string; name: string; email: string }) {
  const [c] = await sql<Customer>(`insert into customers (id, name, email, google_id) values ($1, $2, $3, $4) on conflict (google_id) do update set google_id = excluded.google_id returning ${COLS}`,
    [crypto.randomUUID(), g.name, g.email, g.id]);
  return c;
}
/** Adds a proven number to a Google account. False when another account already has it. */
export async function addPhone(id: string, phone: string) {
  try { if (!(await sql("update customers set phone = $2 where id = $1 and phone is null returning id", [id, phone])).length) return false; }
  catch (e) { if ((e as { code?: string }).code === "23505") return false; throw e; }
  await ownOrders(id, phone);
  return true;
}
/* orders made with this number before there was an account */
const ownOrders = (id: string, phone: string) => sql("update orders set customer_id = $1 where phone = $2 and customer_id is null", [id, phone]);
export async function updateCustomer(id: string, name: string, email: string) {
  await sql("update customers set name = $2, email = $3 where id = $1", [id, name, email]);
}

/* ---------- saved products ---------- */
export const savedIds = cache(async (): Promise<Set<string>> => {
  const c = await currentCustomer();
  return new Set(c ? (await sql<{ product_id: string }>("select product_id from saved where customer_id = $1 order by at desc", [c.id])).map((r) => r.product_id) : []);
});
export async function setSaved(customerId: string, productId: string, on: boolean) {
  if (on) await sql("insert into saved (customer_id, product_id) select $1, id from products where id = $2 on conflict do nothing", [customerId, productId]);
  else await sql("delete from saved where customer_id = $1 and product_id = $2", [customerId, productId]);
}

export type SavedAddress = Address & { id: number };
const address = (r: Row): SavedAddress => ({ id: r.id, name: r.name, phone: r.phone, line: r.line, area: r.area, city: r.city, state: r.state, pin: r.pin });
export async function listAddresses(customerId: string) {
  return (await sql("select * from addresses where customer_id = $1 order by used_at desc limit 10", [customerId])).map(address);
}
export async function rememberAddress(customerId: string, a: Address) {
  const values = [customerId, a.name, a.phone, a.line, a.area, a.city, a.state, a.pin];
  const known = await sql("update addresses set used_at = now() where customer_id=$1 and name=$2 and phone=$3 and line=$4 and area=$5 and city=$6 and state=$7 and pin=$8 returning id", values);
  if (!known.length) await sql("insert into addresses (customer_id, name, phone, line, area, city, state, pin) values ($1,$2,$3,$4,$5,$6,$7,$8)", values);
}
export async function forgetAddress(customerId: string, id: number) {
  await sql("delete from addresses where id = $1 and customer_id = $2", [id, customerId]);
}
