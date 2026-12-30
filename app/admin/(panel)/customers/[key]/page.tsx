import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { STATUS } from "@/lib/admin-words";
import { listAddresses } from "@/lib/customers";
import { inr, shortDay } from "@/lib/format";
import { customerExtras, listCustomers, listOrders } from "@/lib/orders";

/* `key` is the account, or the phone number of someone who ordered before accounts were needed. */
export default async function CustomerPage({ params }: { params: Promise<{ key: string }> }) {
  await requireAdmin();
  const { key } = await params;
  const [c] = await listCustomers("", key.slice(0, 60));
  if (!c) notFound();
  const { rows } = await listOrders({ tab: "all", ...(c.account ? { customer: key } : { phone: key }), limit: 200 });
  const more = c.account ? { ...(await customerExtras(key)), addresses: await listAddresses(key) } : null;
  return (
    <>
      <p><Link className="link" href="/admin/customers">Customers</Link></p>
      <h1>{c.name || "No name yet"}</h1>
      <p className="bar" style={{ marginTop: 8 }}>
        {c.phone && <><a className="link" href={`tel:+91${c.phone}`}>Call {c.phone}</a><a className="link" target="_blank" rel="noopener" href={`https://wa.me/91${c.phone}`}>WhatsApp</a></>}
        {c.email && <a className="link" href={`mailto:${c.email}`}>{c.email}</a>}
        <span>{c.orders === 1 ? "1 order" : `${c.orders} orders`}, {inr(c.spent)}{c.joined && `. Joined ${shortDay(new Date(c.joined).toISOString())}`}</span>
      </p>
      <h2 style={{ marginTop: 32 }}>Orders</h2>
      {rows.length === 0 ? <p className="empty">No orders yet.</p> : <table><tbody>{rows.map((o) => <tr key={o.no}><td><Link className="link" href={`/admin/orders/${o.no}`}>{o.no}</Link><small>{shortDay(o.createdAt)}</small></td><td className="num">{inr(o.total)}</td><td><span className={`chip st-${o.status}`}>{STATUS[o.status]}</span></td></tr>)}</tbody></table>}
      {more && (
        <div className="known">
          <section><h2>In the bag now</h2>{more.bag.length ? <ul>{more.bag.map((b) => <li key={b.id + b.size}><Link className="link" href={`/admin/products/${b.id}`}>{b.name}</Link> {b.size && `${b.size}, `}{b.qty}</li>)}</ul> : <p>Nothing.</p>}</section>
          <section><h2>Saved products</h2>{more.saved.length ? <ul>{more.saved.map((p) => <li key={p.id}><Link className="link" href={`/admin/products/${p.id}`}>{p.name}</Link></li>)}</ul> : <p>Nothing.</p>}</section>
          <section><h2>Addresses</h2>{more.addresses.length ? <ul>{more.addresses.map((a) => <li key={a.id}><b>{a.name}</b>, {a.phone}<br />{[a.line, a.area, a.city, a.state].filter(Boolean).join(", ")} {a.pin}</li>)}</ul> : <p>None yet.</p>}</section>
        </div>
      )}
    </>
  );
}
