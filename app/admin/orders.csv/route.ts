import { isAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";

/* A leading = + - or @ would run as a formula in Excel, so those cells get a quote in front. */
const cell = (v: unknown) => { const s = v === null || v === undefined ? "" : String(v); const safe = typeof v === "string" && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s; return `"${safe.replace(/"/g, '""')}"`; };

export async function GET() {
  if (!(await isAdmin())) return new Response("Log in first", { status: 401 });
  const rows = await sql(`select o.no, to_char(o.created_at at time zone 'Asia/Kolkata', 'YYYY-MM-DD HH24:MI') as ordered, o.status, o.pay_method, o.pay_status, o.name, o.phone, o.email,
    o.address->>'line' as line, o.address->>'area' as area, o.address->>'city' as city, o.address->>'state' as state, o.address->>'pin' as pin,
    (select string_agg(i.qty || ' x ' || i.name || case when i.size <> '' then ' (' || i.size || ')' else '' end, '; ' order by i.id) from order_items i where i.order_id = o.id) as items,
    o.subtotal / 100.0::float8 as items_total, o.discount / 100.0::float8 as coupon_off, o.coupon, o.member_off / 100.0::float8 as member_off, o.wallet_used / 100.0::float8 as wallet_used, o.delivery / 100.0::float8 as delivery, o.cod_fee / 100.0::float8 as cod_charge, o.total / 100.0::float8 as total,
    o.invoice_no, o.courier, o.tracking_no, o.rz_payment as razorpay_payment, o.refund_ref from orders o order by o.id`);
  const head = ["Order", "Ordered", "Status", "Payment method", "Payment", "Name", "Phone", "Email", "Address", "Area", "City", "State", "PIN", "Items", "Items total", "Coupon discount", "Coupon", "Member price", "Paid from wallet", "Delivery", "Cash charge", "Total", "Invoice", "Courier", "Tracking", "Razorpay payment", "Refund"];
  const body = [head.map(cell), ...rows.map((r) => Object.values(r).map(cell))].map((r) => r.join(",")).join("\r\n");
  return new Response(`\uFEFF${body}`, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="orders.csv"`, "Cache-Control": "no-store" } });
}
