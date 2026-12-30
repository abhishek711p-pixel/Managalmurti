import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { STATUS } from "@/lib/admin-words";
import { listAddresses } from "@/lib/customers";
import { inr, shortDay } from "@/lib/format";
import { customerExtras, listCustomers, listOrders } from "@/lib/orders";
import { balances, directTeam, entries, member, teamLevels, withdrawals } from "@/lib/network";
import { adjustMember, changeSponsor } from "@/app/admin/actions";

const KIND: Record<string, string> = { commission: "Commission", reversal: "Taken back", spend: "Spent on order", refund: "Wallet money back", withdraw: "Withdrawal", withdraw_back: "Withdrawal returned", move: "Moved between wallets", adjust: "Adjustment" };
const SPONSOR: Record<string, string> = { unknown: "No member has that code.", self: "A member cannot sponsor themselves.", loop: "That member is in this member's own team, so it would make a circle.", has: "Already has a sponsor." };

/* `key` is the account, or the phone number of someone who ordered before accounts were needed. */
export default async function CustomerPage({ params, searchParams }: { params: Promise<{ key: string }>; searchParams: Promise<{ sponsor?: string; adjust?: string }> }) {
  await requireAdmin();
  const { key } = await params;
  const [c] = await listCustomers("", key.slice(0, 60));
  if (!c) notFound();
  const { rows } = await listOrders({ tab: "all", ...(c.account ? { customer: key } : { phone: key }), limit: 200 });
  const more = c.account ? { ...(await customerExtras(key)), addresses: await listAddresses(key) } : null;
  const sp = await searchParams;
  const net = c.account ? await Promise.all([member(key), balances(key), teamLevels(key), directTeam(key), entries(key, 200), withdrawals({ customer: key })]) : null;
  return (
    <>
      <p><Link className="link" href="/admin/customers">Customers</Link></p>
      <h1>{c.name || "No name yet"}</h1>
      <p className="bar" style={{ marginTop: 8 }}>
        {c.phone && <><a className="link" href={`tel:+91${c.phone}`}>Call {c.phone}</a><a className="link" target="_blank" rel="noopener" href={`https://wa.me/91${c.phone}`}>WhatsApp</a></>}
        {c.email && <a className="link" href={`mailto:${c.email}`}>{c.email}</a>}
        <span>{c.orders === 1 ? "1 order" : `${c.orders} orders`}, {inr(c.spent)}{c.joined && `. Joined ${shortDay(new Date(c.joined).toISOString())}`}</span>
      </p>
      {net && net[0] && (() => {
        const [m, b, levels, team, history, asks] = net;
        const total = levels.reduce((n, l) => n + l.n, 0);
        return (
          <section id="network" style={{ marginTop: 32 }}>
            <h2>Network</h2>
            <p>Member code <b>{m!.code}</b>. Sponsor: {m!.sponsorId ? <Link className="link" href={`/admin/customers/${m!.sponsorId}`}>{m!.sponsorName || "No name"} ({m!.sponsorCode})</Link> : "none"}. Team: {total} {total ? `(${levels.slice(0, 8).map((l) => `level ${l.level}: ${l.n}`).join(", ")}${levels.length > 8 ? ", ..." : ""})` : ""}</p>
            <p className="money-line"><span>Withdrawable <b>{inr(b.cash)}</b></span><span>Shopping <b>{inr(b.spend)}</b></span><span>Pending <b>{inr(b.pending)}</b></span><span>Earned <b>{inr(b.earned)}</b></span></p>
            {m!.payout.holder && <p className="hint">Pays to {[m!.payout.holder, m!.payout.upi && `UPI ${m!.payout.upi}`, m!.payout.account && `A/c ${m!.payout.account}, IFSC ${m!.payout.ifsc}`, m!.payout.pan && `PAN ${m!.payout.pan}`].filter(Boolean).join(", ")}</p>}
            <details><summary>Change sponsor</summary>
              <form action={changeSponsor.bind(null, key)} className="form inline-form"><label className="field"><span>New sponsor&apos;s code</span><input name="code" required maxLength={20} /></label><button className="btn btn-small">Change</button></form>
              <p className="hint">Only future orders follow the new sponsor. Commission already booked stays where it is.</p>
            </details>
            {sp.sponsor && SPONSOR[sp.sponsor] && <p className="err" role="alert">{SPONSOR[sp.sponsor]}</p>}
            <details><summary>Add or take money</summary>
              <form action={adjustMember.bind(null, key)} className="form inline-form">
                <label className="field"><span>Wallet</span><select name="wallet"><option value="cash">Withdrawable</option><option value="spend">Shopping</option></select></label>
                <label className="field"><span>Add or take</span><select name="way"><option value="plus">Add</option><option value="minus">Take</option></select></label>
                <label className="field"><span>Amount (₹)</span><input name="amount" required inputMode="decimal" maxLength={10} /></label>
                <label className="field"><span>Reason the member will see</span><input name="note" required maxLength={200} /></label>
                <button className="btn btn-small">Save</button>
              </form>
            </details>
            {sp.adjust && <p className="err" role="alert">Enter an amount above zero and a reason.</p>}
            {team.length > 0 && <><h3>Joined with this code</h3><table><tbody>{team.map((x) => <tr key={x.id}><td><Link className="link" href={`/admin/customers/${x.id}`}>{x.name || "No name"}</Link><small>{x.code}</small></td><td>{shortDay(new Date(x.joined).toISOString())}</td><td className="num">{x.team} in their team</td><td className="num">{inr(x.bought)} bought</td></tr>)}</tbody></table></>}
            {asks.length > 0 && <><h3>Withdrawals</h3><table><tbody>{asks.map((w) => <tr key={w.id}><td>{shortDay(w.createdAt)}</td><td className="num">{inr(w.amount)}</td><td>{w.status === "requested" ? <Link className="link" href="/admin/network">Waiting</Link> : w.status === "paid" ? `Paid, ${w.ref}` : `Rejected${w.note ? `, ${w.note}` : ""}`}</td></tr>)}</tbody></table></>}
            <h3>Wallet history</h3>
            {history.length === 0 ? <p className="empty">Nothing yet.</p> : <table><tbody>{history.map((e) => (
              <tr key={e.id} style={e.state === "void" ? { opacity: 0.5 } : undefined}><td>{shortDay(e.at)}</td><td>{KIND[e.kind] ?? e.kind}{e.from && ` from ${e.from}, level ${e.level}`}{e.orderNo && <> on <Link className="link" href={`/admin/orders/${e.orderNo}`}>{e.orderNo}</Link></>}{e.note && e.kind !== "commission" && <small>{e.note}</small>}</td><td>{e.wallet === "cash" ? "Withdrawable" : "Shopping"}{e.state !== "done" && ` (${e.state === "pending" ? "pending" : "cancelled"})`}</td><td className={`num ${e.amount < 0 ? "red" : ""}`}>{e.amount < 0 ? "−" : "+"}{inr(Math.abs(e.amount))}</td></tr>
            ))}</tbody></table>}
          </section>
        );
      })()}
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
