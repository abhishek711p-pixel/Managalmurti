import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { day, shortDay } from "@/lib/format";
import { listEnquiries } from "@/lib/store";
import { acknowledgeComplaint, deleteEnquiry, markEnquiry } from "../../actions";

const KIND = { distributor: "Distributor", contact: "Contact form", product: "Product", complaint: "Complaint" } as const;
const after = (iso: string, hours: number) => new Date(new Date(iso).getTime() + hours * 3600_000);

export default async function Enquiries() {
  await requireAdmin();
  const rows = (await listEnquiries()).sort((a, b) => Number(a.done) - Number(b.done) || Number(b.type === "complaint") - Number(a.type === "complaint"));
  return (
    <>
      <h1>Enquiries and complaints</h1>
      <p className="soft" style={{ marginTop: 8 }}>By law a complaint must be acknowledged within 48 hours and settled within one month.</p>
      {rows.length === 0 && <p className="empty">Nothing yet. Messages from the website forms will be listed here.</p>}
      {rows.map((e) => {
        const c = e.type === "complaint", ack = after(e.createdAt, 48), settle = after(e.createdAt, 30 * 24), late = (d: Date) => d.getTime() < Date.now();
        return (
          <article key={e.id} className={`enq${e.done ? " is-done" : ""}`}>
            <div>
              <h2>{e.name} {c && <span className="chip st-return_requested">Complaint {e.no}</span>}</h2>
              <p><a className="link" href={`tel:+91${e.phone}`}>+91 {e.phone.slice(0, 5)} {e.phone.slice(5)}</a>{e.city && `, ${e.city}`}{e.orderNo && <>, <Link className="link" href={`/admin/orders?q=${encodeURIComponent(e.orderNo)}`}>{e.orderNo}</Link></>}</p>
              {e.message && <p className="prose">{e.message}</p>}
              <p className="soft" style={{ marginTop: 6 }}>{e.product ? `Product: ${e.product}` : KIND[e.type]}, {day(e.createdAt)}</p>
              {c && !e.done && <p className={(e.acknowledgedAt ? late(settle) : late(ack)) ? "red" : undefined}>{e.acknowledgedAt ? `Acknowledged. Settle by ${shortDay(settle.toISOString())}.` : `Acknowledge by ${day(ack.toISOString())}.`}</p>}
              {e.reply && <p className="prose"><b>What was done:</b> {e.reply}</p>}
              {c && !e.done && <details><summary>Settle this complaint</summary><form action={markEnquiry.bind(null, e.id, true)} className="form"><label className="field"><span>What was done</span><textarea name="reply" maxLength={2000} required /></label><div><button className="btn">Mark as settled</button></div></form></details>}
            </div>
            <div className="enq-acts">
              {c && !e.done && !e.acknowledgedAt ? <form action={acknowledgeComplaint.bind(null, e.id)}><button className="btn btn-line">I have replied to the customer</button></form>
                : (!c || e.done) && <form action={markEnquiry.bind(null, e.id, !e.done)}><button className="quiet" aria-label={`${e.done ? "Reopen" : "Mark as answered"}: ${e.name}`}>{e.done ? "Reopen" : "Mark as answered"}</button></form>}
              {!c && <details className="enq-del"><summary className="red">Delete</summary><form action={deleteEnquiry.bind(null, e.id)}><p>Delete this message from {e.name}? It cannot be brought back.</p><button className="btn btn-red">Yes, delete</button></form></details>}
            </div>
          </article>
        );
      })}
    </>
  );
}
