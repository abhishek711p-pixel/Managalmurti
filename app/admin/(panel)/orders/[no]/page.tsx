import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { PAY, STATUS, STEP } from "@/lib/admin-words";
import { day, inr } from "@/lib/format";
import { orderCommission } from "@/lib/network";
import { getOrder } from "@/lib/orders";
import type { OrderStatus } from "@/lib/types";
import { saveShopNote, stepOrder } from "../../../actions";
import { CopyText, RefundForm } from "./OrderTools";

/* A ready message in the customer's language. Opened in WhatsApp, sent by a person. */
const SAY: Partial<Record<OrderStatus, [string, string]>> = {
  placed: ["we have received your order", "आपका ऑर्डर हमें मिल गया है"], confirmed: ["your order is confirmed", "आपका ऑर्डर पक्का है"], packed: ["your order is packed", "आपका ऑर्डर पैक हो गया है"],
  shipped: ["your order is on its way", "आपका ऑर्डर रास्ते में है"], delivered: ["your order was delivered", "आपका ऑर्डर डिलीवर हो गया है"], return_requested: ["we have your return request", "आपकी रिटर्न की बात हमें मिल गई है"], cancelled: ["your order was cancelled", "आपका ऑर्डर रद्द हो गया है"],
};

export default async function OrderAdmin({ params, searchParams }: { params: Promise<{ no: string }>; searchParams: Promise<{ late?: string }> }) {
  await requireAdmin();
  const o = await getOrder((await params).no);
  if (!o) notFound();
  const commission = await orderCommission(o.id);
  const h = await headers(), site = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const step = STEP[o.status], say = SAY[o.status];
  const message = say && (o.lang === "hi" ? `नमस्ते ${o.name}, ${say[1]} (${o.no})। यहाँ देखें: ` : `Hello ${o.name}, ${say[0]} (${o.no}). See it here: `) + `${site}/order/${o.no}?k=${o.token}`;
  const address = `${o.name}\n${[o.address.line, o.address.area].filter(Boolean).join(", ")}\n${o.address.city}, ${o.address.state} ${o.address.pin}\n${o.phone}`;
  const canCancel = ["pending_payment", "placed", "confirmed", "packed"].includes(o.status);
  return (
    <>
      <p><Link className="link" href="/admin/orders">Orders</Link></p>
      {(await searchParams).late && <p className="note warn" role="status">Someone had already changed this order. This is how it stands now.</p>}
      <div className="row-head"><h1>{o.no} <span className={`chip st-${o.status}`}>{STATUS[o.status]}</span></h1>
        <div className="bar"><a className="link" target="_blank" href={`/admin/print/${o.no}?what=slip`}>Packing slip</a>{o.invoiceNo && <a className="link" target="_blank" href={`/admin/print/${o.no}`}>Invoice</a>}</div></div>
      <p className="soft">{day(o.createdAt)}</p>

      <div className="cols">
        <div>
          {step && (
            <section className="next-step"><h2>Next step</h2><p>{step.say}</p>
              <form action={stepOrder.bind(null, o.no, step.to)} className="form">
                {step.to === "shipped" && <div className="three"><label className="field"><span>Courier</span><input name="courier" maxLength={60} /></label><label className="field"><span>Tracking number</span><input name="trackingNo" maxLength={60} /></label><label className="field"><span>Tracking link</span><input name="trackingUrl" type="url" maxLength={300} placeholder="https://" /></label></div>}
                <div><button className="btn btn-big">{step.label}</button></div>
              </form>
            </section>
          )}
          {o.status === "pending_payment" && <section className="next-step"><h2>Waiting for payment</h2><p>The stock is held for 30 minutes. If the customer does not pay, the order cancels itself.</p></section>}
          {(o.status === "return_requested" || o.status === "shipped" || o.status === "delivered") && (
            <section className={o.status === "return_requested" ? "next-step" : "box"}>
              {o.status === "return_requested" ? <><h2>Return asked</h2><p>Reason: {o.reason}</p></> : null}
              <details open={o.status === "return_requested"}><summary>{o.status === "shipped" ? "It came back undelivered" : "The items are back with us"}</summary>
                <form action={stepOrder.bind(null, o.no, "returned")} className="form">
                  <label className="tick"><input type="checkbox" name="restock" value="yes" /> The items are fine. Put them back into stock.</label>
                  <div><button className="btn">Mark as returned</button></div>
                </form>
              </details>
              {o.status === "return_requested" && <details><summary>Refuse the return</summary><form action={stepOrder.bind(null, o.no, "delivered")} className="form"><label className="field"><span>Reason, for your record</span><input name="note" maxLength={300} /></label><div><button className="btn btn-line">Refuse return</button></div></form></details>}
            </section>
          )}
          {(o.payStatus === "refund_due" || o.payStatus === "refunding") && <RefundForm no={o.no} amount={inr(o.total)} online={Boolean(o.rzPayment)} stuck={o.payStatus === "refunding"} />}

          <h2>Items</h2>
          <table><tbody>{o.items.map((i, n) => (
            <tr key={n}><td><div className="item">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {i.photo ? <img src={`/media/${i.photo}`} alt="" loading="lazy" decoding="async" /> : <i />}<span>{i.name}{i.size && <small>Size {i.size}</small>}</span></div></td><td className="num">{i.qty} × {inr(i.price)}</td><td className="num">{inr(i.qty * i.price)}</td></tr>
          ))}</tbody></table>
          <dl className="sums">
            <div><dt>Items</dt><dd>{inr(o.subtotal)}</dd></div>
            {o.discount > 0 && <div><dt>Coupon {o.coupon}</dt><dd>−{inr(o.discount)}</dd></div>}
            {o.memberOff > 0 && <div><dt>Member price</dt><dd>−{inr(o.memberOff)}</dd></div>}
            <div><dt>Delivery</dt><dd>{o.delivery ? inr(o.delivery) : "Free"}</dd></div>
            {o.codFee > 0 && <div><dt>Cash on delivery charge</dt><dd>{inr(o.codFee)}</dd></div>}
            {o.walletUsed > 0 && <div><dt>Paid from shopping wallet</dt><dd>−{inr(o.walletUsed)}</dd></div>}
            <div className="sum-total"><dt>{o.walletUsed > 0 ? "To collect" : "Total"}</dt><dd>{inr(o.total)}</dd></div>
          </dl>
          {commission.length > 0 && <>
            <h2>Commission</h2>
            <p className="hint">On {inr(o.commissionBase)}. {o.status === "delivered" ? "Paid into wallets." : ["cancelled", "returned"].includes(o.status) ? "Cancelled with the order." : "Pending until the order is delivered."}</p>
            <table><tbody>{commission.map((c, n) => <tr key={n}><td><Link className="link" href={`/admin/customers/${c.customer_id}`}>{c.name || "No name"}</Link><small>{c.code}, level {c.level}</small></td><td>{c.wallet === "cash" ? "Withdrawable" : "Shopping"}{c.kind === "reversal" ? ", taken back" : c.state === "void" ? ", cancelled" : c.state === "pending" ? ", pending" : ""}</td><td className="num">{c.amount < 0 ? "−" : ""}{inr(Math.abs(c.amount))}</td></tr>)}</tbody></table>
          </>}
          {canCancel && <details className="fold"><summary className="red">Cancel this order</summary><form action={stepOrder.bind(null, o.no, "cancelled")} className="form"><label className="field"><span>Reason</span><input name="note" maxLength={300} required /></label><p className="hint">The items go back into stock.{o.payStatus === "paid" && " The customer has paid, so a refund will be due."}</p><div><button className="btn">Yes, cancel the order</button></div></form></details>}
        </div>

        <div>
          <section className="box"><h2>Customer</h2>
            <p><Link className="link" href={`/admin/customers/${o.customerId ?? o.phone}`}>{o.name}</Link></p>
            <p className="bar"><a className="link" href={`tel:+91${o.phone}`}>Call {o.phone}</a>{message && <a className="link" target="_blank" rel="noopener" href={`https://wa.me/91${o.phone}?text=${encodeURIComponent(message)}`}>WhatsApp update</a>}</p>
            {o.email && <p><a className="link" href={`mailto:${o.email}`}>{o.email}</a></p>}
            <h2>Address</h2><p className="prose">{address}</p><CopyText text={address} />
            {o.customerNote && <><h2>Customer’s note</h2><p className="prose">{o.customerNote}</p></>}
          </section>
          <section className="box"><h2>Payment</h2><p>{o.payMethod === "cod" ? "Cash on delivery" : "Online"}. <b>{PAY[o.payStatus]}</b></p>{o.rzPayment && <p className="soft">Razorpay {o.rzPayment}</p>}{o.refundRef && <p className="soft">Refund {o.refundRef}</p>}{o.invoiceNo && <p className="soft">Invoice {o.invoiceNo}</p>}
            {o.trackingNo && <><h2>Courier</h2><p>{o.courier} {o.trackingUrl ? <a className="link" href={o.trackingUrl} target="_blank" rel="noopener noreferrer">{o.trackingNo}</a> : o.trackingNo}</p></>}</section>
          <section className="box"><h2>History</h2><ol className="history">{o.events.map((e, n) => <li key={n}><b>{STATUS[e.status as OrderStatus] ?? (e.status === "refunded" ? "Refunded" : "Note")}</b> <span className="soft">{day(e.at)}, {{ shop: "by shop", customer: "by customer", system: "automatic" }[e.by]}</span>{e.note && <p>{e.note}</p>}</li>)}</ol></section>
          <form action={saveShopNote.bind(null, o.no)} className="box form"><label className="field"><span>Private note</span><textarea name="note" defaultValue={o.shopNote} maxLength={2000} style={{ minHeight: 80 }} /><small>Only you can see this.</small></label><div><button className="btn btn-line">Save note</button></div></form>
        </div>
      </div>
    </>
  );
}
