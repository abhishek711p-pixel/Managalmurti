import Link from "next/link";
import { payWithdrawal, rejectWithdrawal } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/auth";
import { inr, shortDay } from "@/lib/format";
import { networkTotals, rules, topEarners, withdrawals, type Payout } from "@/lib/network";
import { getSettings } from "@/lib/store";

const payTo = (p: Payout) => [p.holder, p.upi && `UPI ${p.upi}`, p.account && `A/c ${p.account}, IFSC ${p.ifsc}`, p.pan && `PAN ${p.pan}`].filter(Boolean);

export default async function Network() {
  await requireAdmin();
  const [t, waiting, done, top, s] = await Promise.all([networkTotals(), withdrawals({ status: "requested" }), withdrawals({}), topEarners(), getSettings()]);
  const r = rules(s);
  const closed = done.filter((w) => w.status !== "requested").slice(0, 50);
  const boxes: [string, string, string?][] = [
    ["Members", t.members.toLocaleString("en-IN"), `${t.sponsored.toLocaleString("en-IN")} joined with a code`],
    ["Commission pending", inr(t.pending), "On orders not delivered yet"],
    ["Commission earned", inr(t.earned), "On delivered orders, after returns"],
    ["In withdrawable wallets", inr(t.cash)],
    ["In shopping wallets", inr(t.spend)],
    ["Withdrawals to pay", inr(t.waiting), `${t.waitingN} waiting. ${inr(t.paid)} paid so far`],
  ];
  return (
    <>
      <div className="row-head"><h1>Network</h1><Link className="btn btn-line" href="/admin/settings">Commission settings</Link></div>
      <p className="hint">{r.on ? `Running. Sponsor gets ${r.sponsor}%, ${r.pass}% passes up each level, members pay ${r.memberOff}% less.` : "Paused. No member prices and no new commission until it is switched on in Settings."}</p>
      <ul className="tiles">{boxes.map(([label, value, note]) => <li key={label}><span>{label}</span><b>{value}</b>{note && <small>{note}</small>}</li>)}</ul>

      <h2 style={{ marginTop: 36 }}>Withdrawals to pay</h2>
      {waiting.length === 0 ? <p className="empty">Nobody is waiting.</p> : (
        <table><thead><tr><th>Member</th><th>Pay to</th><th className="num">Amount</th><th>Asked</th><th></th></tr></thead>
          <tbody>{waiting.map((w) => (
            <tr key={w.id}>
              <td><Link className="link" href={`/admin/customers/${w.customerId}`}>{w.name || "No name"}</Link><small>{w.code}{w.phone && `, ${w.phone}`}</small></td>
              <td>{payTo(w.payout).map((l) => <div key={l}>{l}</div>)}</td>
              <td className="num"><b>{inr(w.amount)}</b></td>
              <td>{shortDay(w.createdAt)}</td>
              <td className="acts">
                <details><summary>Mark paid</summary><form action={payWithdrawal.bind(null, w.id)} className="form"><label className="field"><span>UTR or reference</span><input name="ref" required maxLength={120} /></label><p className="hint">Pay by bank or UPI first, then record it here.</p><button className="btn btn-small">Mark paid</button></form></details>
                <details><summary className="red">Reject</summary><form action={rejectWithdrawal.bind(null, w.id)} className="form"><label className="field"><span>Reason the member will see</span><input name="note" maxLength={200} /></label><p className="hint">The money goes back to their withdrawable wallet.</p><button className="btn btn-red btn-small">Reject</button></form></details>
              </td>
            </tr>
          ))}</tbody></table>
      )}

      <h2 style={{ marginTop: 36 }}>Top earners</h2>
      {top.length === 0 ? <p className="empty">No commission earned yet.</p> : (
        <table><thead><tr><th>Member</th><th className="num">Direct team</th><th className="num">Earned</th></tr></thead>
          <tbody>{top.map((m) => <tr key={m.id}><td><Link className="link" href={`/admin/customers/${m.id}`}>{m.name || "No name"}</Link><small>{m.code}</small></td><td className="num">{m.team}</td><td className="num">{inr(m.earned)}</td></tr>)}</tbody></table>
      )}

      {closed.length > 0 && <>
        <h2 style={{ marginTop: 36 }}>Recent withdrawals</h2>
        <table><tbody>{closed.map((w) => <tr key={w.id}><td><Link className="link" href={`/admin/customers/${w.customerId}`}>{w.name || "No name"}</Link><small>{w.code}</small></td><td className="num">{inr(w.amount)}</td><td>{w.status === "paid" ? `Paid, ${w.ref}` : <span className="red">Rejected{w.note && `, ${w.note}`}</span>}</td><td>{w.doneAt && shortDay(w.doneAt)}</td></tr>)}</tbody></table>
      </>}
    </>
  );
}
