import Link from "next/link";
import { PickFilter } from "../PickFilter";
import { requireAdmin } from "@/lib/auth";
import { PAY, STATUS } from "@/lib/admin-words";
import { day, inr } from "@/lib/format";
import { isTab, listOrders, orderCounts, releaseUnpaid } from "@/lib/orders";

const TABS: [string, string][] = [["todo", "To do"], ["placed", "New"], ["confirmed", "Confirmed"], ["packed", "Packed"], ["shipped", "Shipped"], ["delivered", "Delivered"], ["returns", "Returns"], ["refunds", "Refunds due"], ["cancelled", "Cancelled"], ["unpaid", "Payment pending"], ["all", "All"]];
const SIZE = 50;

export default async function Orders({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string; page?: string }> }) {
  await requireAdmin();
  await releaseUnpaid();
  const sp = await searchParams;
  const q = String(sp.q ?? "").trim().slice(0, 60), tab = q ? "all" : isTab(String(sp.tab)) ? String(sp.tab) : "todo", page = Math.max(1, Math.floor(Number(sp.page)) || 1);
  const [counts, { rows, total }] = await Promise.all([orderCounts(), listOrders({ tab, q, limit: SIZE, offset: (page - 1) * SIZE })]);
  const link = (n: number) => `/admin/orders?${new URLSearchParams({ tab, ...(q && { q }), page: String(n) })}`;
  return (
    <>
      <div className="row-head"><h1>Orders</h1>
        <div className="bar"><form action="/admin/orders" className="search"><input type="search" name="q" defaultValue={q} aria-label="Search orders" placeholder="Order, name, phone, city" /><button className="btn">Search</button></form><a className="link" href="/admin/orders.csv">Download all (CSV)</a></div>
      </div>
      <PickFilter action="/admin/orders" name="tab" label="Show orders" value={tab} options={TABS.map(([k, label]) => [k, `${label} (${counts[k]})`])} />
      {q && <p style={{ marginTop: 18 }}>{total} found for “{q}”. <Link className="link" href="/admin/orders">Clear search</Link></p>}
      {rows.length === 0 ? <p className="empty">{q ? "No order matches that." : tab === "todo" ? "Nothing to do. New orders will show up here." : "No orders in this list."}</p> : (
        <table className="orders">
          <thead><tr><th>Order</th><th>Customer</th><th className="num">Pieces</th><th className="num">Total</th><th>Payment</th><th>Status</th></tr></thead>
          <tbody>{rows.map((o) => (
            <tr key={o.no}>
              <td><Link className="link" href={`/admin/orders/${o.no}`}>{o.no}</Link><small>{day(o.createdAt)}</small></td>
              <td>{o.name}<small>{o.city}, {o.phone}</small></td>
              <td className="num">{o.pieces}</td><td className="num">{inr(o.total)}</td>
              <td>{o.payMethod === "cod" ? "Cash on delivery" : "Online"}<small className={o.payStatus === "refund_due" ? "red" : undefined}>{PAY[o.payStatus as keyof typeof PAY]}</small></td>
              <td><span className={`chip st-${o.status}`}>{STATUS[o.status]}</span></td>
            </tr>
          ))}</tbody>
        </table>
      )}
      {total > SIZE && <p className="bar" style={{ marginTop: 20 }}>{page > 1 && <Link className="link" href={link(page - 1)}>Previous</Link>}<span>Page {page} of {Math.ceil(total / SIZE)}</span>{page * SIZE < total && <Link className="link" href={link(page + 1)}>Next</Link>}</p>}
    </>
  );
}
