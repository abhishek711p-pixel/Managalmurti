import "server-only";
import { randomBytes } from "node:crypto";
import { quote, type CouponProblem } from "./bag";
import { sql, tx, type Row, type Sql } from "./db";
import { bookCommission, lockMember, orderMoved } from "./network";
import { createPayment, onlineReady, paymentsOf, refundPayment } from "./razorpay";
import { getSettings, iso, nextNumber } from "./store";
import type { Address, Order, OrderEvent, OrderItem, OrderStatus, PayMethod } from "./types";

const HOLD_MINUTES = 30; // how long stock waits for an online payment

/* What can happen next. Anything not listed is refused, whoever asks. */
const NEXT: Record<OrderStatus, OrderStatus[]> = {
  pending_payment: ["cancelled"],
  placed: ["confirmed", "cancelled"],
  confirmed: ["packed", "cancelled"],
  packed: ["shipped", "cancelled"],
  shipped: ["delivered", "returned"],
  delivered: ["return_requested", "returned"],
  return_requested: ["returned", "delivered"],
  returned: [],
  cancelled: [],
};
export const customerCanCancel = (o: Order) => ["pending_payment", "placed", "confirmed"].includes(o.status);
export function returnUntil(o: Order, days: number) {
  if (o.status !== "delivered" || !o.deliveredAt || !(days > 0)) return null;
  const until = new Date(new Date(o.deliveredAt).getTime() + days * 86400_000);
  return until.getTime() > Date.now() ? until.toISOString() : null;
}

const order = (r: Row, items: OrderItem[], events: OrderEvent[]): Order => ({
  id: r.id, no: r.no, token: r.token, customerId: r.customer_id, status: r.status, payMethod: r.pay_method, payStatus: r.pay_status,
  name: r.name, phone: r.phone, email: r.email, address: r.address, lang: r.lang, subtotal: r.subtotal, discount: r.discount, coupon: r.coupon,
  delivery: r.delivery, codFee: r.cod_fee, total: r.total, memberOff: r.member_off, walletUsed: r.wallet_used, commissionBase: r.commission_base, customerNote: r.customer_note, shopNote: r.shop_note, reason: r.reason,
  courier: r.courier, trackingNo: r.tracking_no, trackingUrl: r.tracking_url, invoiceNo: r.invoice_no, invoiceAt: iso(r.invoice_at),
  rzOrder: r.rz_order, rzPayment: r.rz_payment, refundRef: r.refund_ref, createdAt: iso(r.created_at)!, deliveredAt: iso(r.delivered_at), items, events,
});
async function withDetails(rows: Row[], q: Sql = sql): Promise<Order[]> {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const items = await q("select * from order_items where order_id = any($1) order by id", [ids]);
  const events = await q("select * from order_events where order_id = any($1) order by at, id", [ids]);
  return rows.map((r) => order(r,
    items.filter((i) => i.order_id === r.id).map((i) => ({ productId: i.product_id, slug: i.slug, name: i.name, nameHi: i.name_hi, size: i.size, photo: i.photo, hsn: i.hsn, gstRate: i.gst_rate, mrp: i.mrp, price: i.price, qty: i.qty })),
    events.filter((e) => e.order_id === r.id).map((e) => ({ status: e.status, by: e.by, note: e.note, at: iso(e.at)! }))));
}
export async function getOrder(no: string) {
  return (await withDetails(await sql("select * from orders where no = $1", [no])))[0] ?? null;
}
export async function customerOrders(customerId: string) {
  return withDetails(await sql("select * from orders where customer_id = $1 order by created_at desc limit 100", [customerId]));
}

const event = (q: Sql, id: number, status: string, by: OrderEvent["by"], note = "") =>
  q("insert into order_events (order_id, status, by, note) values ($1,$2,$3,$4)", [id, status, by, note]);

export type PlaceProblem = { problem: "empty" | "stock" | "changed" | "cod" | "online" | "closed" } | { problem: "coupon"; why: CouponProblem };
export type PlaceInput = {
  bag: string; customerId: string | null; pay: PayMethod; address: Address; email: string; note: string; lang: string;
  /** The total the customer saw. If it is no longer right, they are asked again. */
  seen: number;
};

export async function placeOrder(p: PlaceInput): Promise<{ no: string; token: string } | PlaceProblem> {
  await releaseUnpaid();
  return tx(async (q) => {
    /* the bag row is locked first, so pressing the button twice makes one order */
    const [bag] = await q("select id from bags where id = $1 for update", [p.bag]);
    if (!bag) return { problem: "empty" as const };
    await q("select v.id from variants v join bag_items i on i.product_id = v.product_id and i.size = v.size where i.bag_id = $1 order by v.id for update of v", [p.bag]);
    await q("select code from coupons where code = (select coupon from bags where id = $1) for update", [p.bag]);
    if (p.customerId) await lockMember(q, p.customerId);
    const s = await getSettings(q);
    if (s.ordersOpen !== "yes") return { problem: "closed" as const };
    const b = await quote(q, p.bag, p.pay, s, p.address.phone);
    if (!b.lines.length) return { problem: "empty" as const };
    if (!b.ok) return { problem: "stock" as const };
    if (b.coupon && b.couponProblem) return { problem: "coupon" as const, why: b.couponProblem };
    if (p.pay === "cod" && !b.codAllowed) return { problem: "cod" as const };
    if (p.pay === "online" && !onlineReady()) return { problem: "online" as const };
    if (b.total !== p.seen) return { problem: "changed" as const };

    /* a sequence never makes two checkouts wait for each other; a number lost to a failed checkout is just skipped */
    const no = `MM${(await q<{ n: string }>("select nextval('order_no') as n"))[0].n}`;
    const token = randomBytes(18).toString("base64url");
    const free = b.total === 0;
    const status: OrderStatus = p.pay === "online" && !free ? "pending_payment" : "placed";
    const [{ id }] = await q<{ id: number }>(
      `insert into orders (no, token, customer_id, status, pay_method, pay_status, name, phone, email, address, lang, subtotal, discount, coupon, delivery, cod_fee, total, customer_note, member_off, wallet_used)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20) returning id`,
      [no, token, p.customerId, status, p.pay, free ? "paid" : "pending", p.address.name, p.address.phone, p.email, JSON.stringify(p.address), p.lang,
        b.subtotal, b.discount, b.discount ? b.coupon : null, b.delivery, p.pay === "cod" ? b.codFee : 0, b.total, p.note, b.memberOff, b.walletUse]);
    if (b.walletUse > 0 && p.customerId)
      await q("insert into wallet_entries (customer_id, wallet, amount, kind, order_id, note) values ($1, 'spend', $2, 'spend', $3, $4)", [p.customerId, -b.walletUse, id, `Paid for ${no}`]);
    await bookCommission(q, id, p.customerId, b.base, s);
    for (const l of b.lines) {
      await q("update variants set stock = stock - $3 where product_id = $1 and size = $2", [l.productId, l.size, l.qty]);
      await q("insert into stock_moves (product_id, size, change, reason) values ($1,$2,$3,$4)", [l.productId, l.size, -l.qty, `Order ${no}`]);
      await q("insert into order_items (order_id, product_id, slug, name, name_hi, size, photo, hsn, gst_rate, mrp, price, qty) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)",
        [id, l.productId, l.slug, l.name, l.nameHi, l.size, l.photo, l.hsn, l.gstRate, l.mrp, l.price, l.qty]);
    }
    await event(q, id, status, "customer");
    await q("delete from bag_items where bag_id = $1", [p.bag]);
    await q("update bags set coupon = null, use_wallet = false where id = $1", [p.bag]);
    return { no, token };
  });
}

async function putBack(q: Sql, o: Row) {
  if (!o.stock_held) return;
  for (const i of await q("select product_id, size, qty from order_items where order_id = $1 order by product_id, size", [o.id])) {
    const found = await q("update variants set stock = stock + $3 where product_id = $1 and size = $2 returning id", [i.product_id, i.size, i.qty]);
    if (found.length) await q("insert into stock_moves (product_id, size, change, reason) values ($1,$2,$3,$4)", [i.product_id, i.size, i.qty, `Back from ${o.no}`]);
  }
  await q("update orders set stock_held = false where id = $1", [o.id]);
}

export type Change = { by: OrderEvent["by"]; note?: string; reason?: string; restock?: boolean; courier?: string; trackingNo?: string; trackingUrl?: string };

/** Moves an order to its next step, with everything that has to happen at the same time. */
export function moveOrder(no: string, to: OrderStatus, c: Change): Promise<boolean> {
  return tx((q) => move(q, no, to, c));
}
async function move(q: Sql, no: string, to: OrderStatus, c: Change): Promise<boolean> {
  const [o] = await q("select * from orders where no = $1 for update", [no]);
  if (!o || !NEXT[o.status as OrderStatus].includes(to)) return false;
  if (to === "packed" && !o.invoice_no) {
    const now = new Date(Date.now() + 5.5 * 3600_000), y = now.getUTCMonth() >= 3 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
    await q("update orders set invoice_no = $2, invoice_at = now() where id = $1", [o.id, `MM/${String(y).slice(2)}-${String(y + 1).slice(2)}/${String(await nextNumber(q, "invoice")).padStart(4, "0")}`]);
  }
  if (to === "shipped") await q("update orders set courier = $2, tracking_no = $3, tracking_url = $4 where id = $1", [o.id, c.courier ?? "", c.trackingNo ?? "", c.trackingUrl ?? ""]);
  if (to === "delivered" && o.status === "shipped") {
    await q("update orders set delivered_at = now() where id = $1", [o.id]);
    if (o.pay_method === "cod") await q("update orders set pay_status = 'paid' where id = $1", [o.id]);
  }
  if (to === "cancelled" || to === "returned") {
    if (to === "cancelled" || c.restock) await putBack(q, o);
    const pay = o.pay_status === "paid" && o.total > 0 ? "refund_due" : o.pay_status === "pending" ? "none" : o.pay_status;
    await q("update orders set pay_status = $2 where id = $1", [o.id, pay]);
  }
  await orderMoved(q, o as { id: number; customer_id: string | null; wallet_used: number; commission_state: string }, to);
  await q("update orders set status = $2, reason = case when $3 <> '' then $3 else reason end where id = $1", [o.id, to, c.reason ?? ""]);
  await event(q, o.id, to, c.by, c.note ?? c.reason ?? "");
  return true;
}

/* ---------- online payment ---------- */

/** Makes the Razorpay order that the payment window needs, once per order. */
export async function preparePayment(o: Order) {
  if (o.rzOrder) return o.rzOrder;
  const made = await createPayment(o.total, o.no);
  const [r] = await sql<{ rz_order: string }>("update orders set rz_order = coalesce(rz_order, $2) where id = $1 returning rz_order", [o.id, made.id]);
  return r.rz_order;
}

/** Safe to call many times: from the browser, the webhook and the checks below. */
export function markPaid(rzOrder: string, payment: string, amount: number | null) {
  return tx(async (q) => {
    const [o] = await q("select * from orders where rz_order = $1 for update", [rzOrder]);
    if (!o || (amount !== null && amount !== o.total)) return false;
    if (o.rz_payment) return true;
    if (o.status === "pending_payment") {
      await q("update orders set status = 'placed', pay_status = 'paid', rz_payment = $2 where id = $1", [o.id, payment]);
      await event(q, o.id, "placed", "system", "Payment received");
    } else {
      /* paid after the order was already cancelled: the money has to go back */
      await q("update orders set pay_status = 'refund_due', rz_payment = $2 where id = $1", [o.id, payment]);
      await event(q, o.id, "note", "system", "Payment arrived after the order was cancelled. Refund it.");
    }
    return true;
  });
}
/** Asks Razorpay directly, in case neither the browser nor the webhook told us. */
export async function checkPayment(rzOrder: string) {
  if (!onlineReady()) return false;
  const paid = (await paymentsOf(rzOrder)).find((p) => p.status === "captured");
  return paid ? markPaid(rzOrder, paid.id, paid.amount) : false;
}
/** Cancels online orders nobody paid for, and puts their stock back. */
export async function releaseUnpaid() {
  const old = await sql<{ no: string; rz_order: string | null }>("select no, rz_order from orders where status = 'pending_payment' and created_at < now() - make_interval(mins => $1::int) limit 20", [HOLD_MINUTES]);
  for (const o of old) {
    try { if (o.rz_order && (await checkPayment(o.rz_order))) continue; }
    catch (e) { console.error(`Could not check the payment of ${o.no}. It stays open for now.`, e); continue; }
    await moveOrder(o.no, "cancelled", { by: "system", reason: "Payment was not completed" });
  }
}

/** Sends the money back through Razorpay, or records a refund made by hand. */
export async function refundOrder(no: string, byHand: string | null): Promise<string | null> {
  const [o] = await sql("update orders set pay_status = 'refunding' where no = $1 and (pay_status = 'refund_due' or (pay_status = 'refunding' and $2::boolean)) returning *", [no, byHand !== null]);
  if (!o) return "This order has no refund due.";
  let ref = byHand;
  if (ref === null) {
    try { ref = (await refundPayment(o.rz_payment, o.total, no)).id; }
    catch (e) {
      await sql("update orders set pay_status = 'refund_due' where id = $1", [o.id]);
      return `Razorpay did not accept the refund: ${(e as Error).message}`;
    }
  }
  await sql("update orders set pay_status = 'refunded', refund_ref = $2 where id = $1", [o.id, ref]);
  await event(sql, o.id, "refunded", "shop", ref ?? "");
  return null;
}

/* ---------- admin lists ---------- */

export async function setShopNote(no: string, note: string) { await sql("update orders set shop_note = $2 where no = $1", [no, note]); }

export type OrderRow = { no: string; status: OrderStatus; payMethod: PayMethod; payStatus: string; name: string; phone: string; city: string; total: number; pieces: number; createdAt: string };
const TABS: Record<string, string> = {
  todo: "o.status in ('placed','confirmed','packed','return_requested') or o.pay_status = 'refund_due'",
  placed: "o.status = 'placed'", confirmed: "o.status = 'confirmed'", packed: "o.status = 'packed'", shipped: "o.status = 'shipped'", delivered: "o.status = 'delivered'",
  asked: "o.status = 'return_requested'", returns: "o.status in ('return_requested','returned')", refunds: "o.pay_status = 'refund_due'", cancelled: "o.status = 'cancelled'", unpaid: "o.status = 'pending_payment'", all: "true",
};
export const isTab = (t: string) => t in TABS;
export async function listOrders(o: { tab: string; q?: string; phone?: string; customer?: string; limit?: number; offset?: number }) {
  const where = [`(${TABS[o.tab] ?? "true"})`], args: unknown[] = [];
  if (o.q) { args.push(`%${o.q.replace(/[%_\\]/g, "\\$&")}%`); where.push(`(o.no ilike $${args.length} or o.name ilike $${args.length} or o.phone like $${args.length} or o.address->>'city' ilike $${args.length} or o.tracking_no ilike $${args.length})`); }
  if (o.phone) { args.push(o.phone); where.push(`o.phone = $${args.length} and o.customer_id is null`); }
  if (o.customer) { args.push(o.customer); where.push(`o.customer_id = $${args.length}`); }
  const from = `from orders o where ${where.join(" and ")}`;
  const [{ n }] = await sql<{ n: number }>(`select count(*)::int as n ${from}`, args);
  const rows = await sql(`select o.*, (select coalesce(sum(qty), 0)::int from order_items i where i.order_id = o.id) as pieces ${from} order by o.created_at ${o.tab === "todo" ? "asc" : "desc"} limit ${Math.floor(o.limit ?? 50)} offset ${Math.floor(o.offset ?? 0)}`, args);
  return { total: n, rows: rows.map((r): OrderRow => ({ no: r.no, status: r.status, payMethod: r.pay_method, payStatus: r.pay_status, name: r.name, phone: r.phone, city: r.address.city, total: r.total, pieces: r.pieces, createdAt: iso(r.created_at)! })) };
}
export async function orderCounts() {
  const [r] = await sql(`select ${Object.entries(TABS).map(([k, w]) => `count(*) filter (where ${w})::int as ${k}`).join(", ")} from orders o`);
  return r as Record<string, number>;
}

/* Sales means orders that were placed and not cancelled or returned. Days are Indian days. */
const SOLD = "status not in ('pending_payment','cancelled','returned')";
export async function dashboard() {
  const days = await sql<{ day: string; total: number; orders: number }>(
    `select to_char(d, 'YYYY-MM-DD') as day, coalesce(sum(o.total), 0)::float8 as total, count(o.id)::int as orders
     from generate_series((now() at time zone 'Asia/Kolkata')::date - 29, (now() at time zone 'Asia/Kolkata')::date, interval '1 day') d
     left join (select id, total, created_at from orders where ${SOLD} and created_at >= now() - interval '31 days') o on (o.created_at at time zone 'Asia/Kolkata')::date = d::date
     group by d order by d`);
  const top = await sql<{ name: string; product_id: string; pieces: number; total: number }>(
    `select max(i.name) as name, i.product_id, sum(i.qty)::int as pieces, sum(i.qty * i.price)::float8 as total from order_items i join orders o on o.id = i.order_id
     where o.${SOLD} and o.created_at > now() - interval '30 days' group by i.product_id order by pieces desc, total desc limit 5`);
  const low = await sql<{ id: string; name: string; size: string; stock: number }>(
    "select p.id, p.name, v.size, v.stock from variants v join products p on p.id = v.product_id where p.live and v.stock <= 3 order by v.stock, p.name limit 8");
  return { days, top, low };
}

/* One row for each account, and one for each number that ordered before accounts were needed. */
export type CustomerRow = { key: string; account: boolean; code: string | null; name: string; phone: string | null; email: string; google: boolean; joined: string | null; orders: number; spent: number; last: string | null };
export async function listCustomers(search = "", key: string | null = null) {
  const like = `%${search.replace(/[%_\\]/g, "\\$&")}%`;
  return sql<CustomerRow>(
    `with sums as (select coalesce(customer_id, phone) as key, (array_agg(name order by created_at desc))[1] as name, max(phone) as phone, count(*)::int as orders,
       coalesce(sum(total) filter (where ${SOLD}), 0)::float8 as spent, max(created_at) as last from orders group by coalesce(customer_id, phone)),
     people as (select coalesce(c.id, s.key) as key, c.id is not null as account, c.code, coalesce(nullif(c.name, ''), s.name, '') as name, case when c.id is null then s.phone else c.phone end as phone,
       coalesce(c.email, '') as email, c.google_id is not null as google, c.created_at as joined, coalesce(s.orders, 0) as orders, coalesce(s.spent, 0)::float8 as spent, s.last
       from sums s full join customers c on c.id = s.key)
     select * from people where ($2::text is null or key = $2) and (coalesce(phone, '') like $1 or name ilike $1 or email ilike $1 or coalesce(code, '') ilike $1) order by coalesce(last, joined) desc nulls last limit 300`, [like, key]);
}
/** What the shop knows about one account besides its orders. */
export async function customerExtras(id: string) {
  const saved = await sql<{ id: string; name: string }>("select p.id, p.name from saved s join products p on p.id = s.product_id where s.customer_id = $1 order by s.at desc limit 50", [id]);
  const bag = await sql<{ id: string; name: string; size: string; qty: number }>("select p.id, p.name, i.size, i.qty from bags b join bag_items i on i.bag_id = b.id join products p on p.id = i.product_id where b.customer_id = $1 order by i.added_at", [id]);
  return { saved, bag };
}
