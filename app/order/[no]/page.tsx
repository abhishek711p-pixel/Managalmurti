import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CancelOrder, ReturnOrder } from "@/components/shop/OrderForms";
import { PayNow } from "@/components/shop/PayNow";
import { SumRows } from "@/components/shop/SumRows";
import { Site } from "@/components/Site";
import { currentCustomer } from "@/lib/customers";
import { day, fill, inr, shortDay } from "@/lib/format";
import { getText } from "@/lib/i18n";
import type { ShopText } from "@/lib/i18n-shop";
import { customerCanCancel, getOrder, releaseUnpaid, returnUntil } from "@/lib/orders";
import { onlineReady } from "@/lib/razorpay";
import { getSettings } from "@/lib/store";
import { payLine } from "@/lib/words";

export const metadata: Metadata = { title: "Order", robots: { index: false }, referrer: "no-referrer" };
const COLOR: Record<string, string> = { pending_payment: "#f4b41a", placed: "#f4b41a", confirmed: "#0b7a75", packed: "#0b7a75", shipped: "#2a2a86", delivered: "#0b7a75", return_requested: "#c93a1b", returned: "#14304a", cancelled: "#14304a" };

export default async function OrderPage({ params, searchParams }: { params: Promise<{ no: string }>; searchParams: Promise<{ k?: string; pay?: string }> }) {
  const { no } = await params, { k, pay } = await searchParams;
  const { t, pick } = await getText();
  let o = await getOrder(no);
  const me = await currentCustomer();
  if (!o || !((typeof k === "string" && k === o.token) || (me && me.id === o.customerId))) notFound();
  if (o.status === "pending_payment") { await releaseUnpaid(); o = (await getOrder(no))!; }
  const s = await getSettings();
  const till = returnUntil(o, Number(s.returnDays));
  const color = COLOR[o.status];
  const pieces = o.items.reduce((n, i) => n + i.qty, 0);
  const mrpTotal = o.items.reduce((n, i) => n + i.mrp * i.qty, 0);
  const label = (st: string) => t.s[`st_${st}` as keyof ShopText] ?? st;
  return (
    <Site>
      <div className="band" style={{ "--c": color, "--on": color === "#f4b41a" ? "var(--navy-deep)" : "#fff" } as React.CSSProperties}>
        <div className="wrap order-head">
          <p>{t.s.order} <b>{o.no}</b>. {fill(t.s.orderOn, { date: day(o.createdAt) })}</p>
          <h1>{label(o.status)}</h1>
          <p className="order-say">{fill(t.s[`tx_${o.status}` as keyof ShopText], { date: o.deliveredAt ? shortDay(o.deliveredAt) : "" })}</p>
          {o.status === "pending_payment" && onlineReady() && <PayNow no={o.no} token={o.token} auto={pay === "1"} t={{ pay: fill(t.s.payNow, { amount: inr(o.total) }), opening: t.s.opening, fail: t.s.payFail, wait: t.s.payWait }} />}
        </div>
      </div>
      <div className="wrap checkout">
        <div className="order-main">
          {o.status === "shipped" && (o.courier || o.trackingNo) && (
            <dl className="facts box">
              {o.courier && <div><dt>{t.s.courier}</dt><dd>{o.courier}</dd></div>}
              {o.trackingNo && <div><dt>{t.s.trackingNo}</dt><dd>{o.trackingNo}</dd></div>}
              {o.trackingUrl && <div><dd><a className="link" href={o.trackingUrl} target="_blank" rel="noopener noreferrer">{t.s.trackCourier}</a></dd></div>}
            </dl>
          )}
          <h2>{t.s.items}</h2>
          <ul className="bag-rows">
            {o.items.map((i, n) => (
              <li key={n}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {i.photo ? <img src={`/media/${i.photo}`} alt="" loading="lazy" decoding="async" /> : <i />}
                <div><h3>{pick(i.name, i.nameHi)}</h3><p className="soft">{[i.size && fill(t.s.size, { size: i.size }), fill(t.s.qty, { n: i.qty })].filter(Boolean).join(", ")}</p></div>
                <p className="line-price"><b>{inr(i.price * i.qty)}</b></p>
              </li>
            ))}
          </ul>
          <h2>{t.s.progress}</h2>
          <ol className="steps-line">
            {o.events.map((e, i) => <li key={i} aria-current={i === o!.events.length - 1 ? "step" : undefined}><b>{label(e.status)}</b><span className="soft">{day(e.at)}</span>{e.by === "customer" && e.note && <span>{e.note}</span>}</li>)}
          </ol>
        </div>
        <aside className="summary">
          <SumRows t={t.s} s={{ count: pieces, mrpTotal, subtotal: o.subtotal, discount: o.discount, coupon: o.coupon, delivery: o.delivery, codFee: o.codFee, total: o.total, memberOff: o.memberOff, walletUse: o.walletUsed }} fee={o.codFee} />
          <p><b>{t.s.paymentLine}</b><br />{payLine(o, t.s)}</p>
          <p><b>{t.s.deliverTo}</b><br />{o.name}<br />{[o.address.line, o.address.area, o.address.city].filter(Boolean).join(", ")}<br />{o.address.state} {o.address.pin}<br />{o.phone}</p>
          {o.invoiceNo && <Link className="btn btn-line" href={`/order/${o.no}/invoice?k=${o.token}`} target="_blank">{t.s.invoice}</Link>}
          {customerCanCancel(o) && <CancelOrder no={o.no} token={o.token} t={t.s} paid={o.payStatus === "paid"} />}
          {till && <ReturnOrder no={o.no} token={o.token} t={t.s} till={fill(t.s.returnTill, { date: shortDay(till) })} />}
          <Link className="link" href={`/complaint?order=${o.no}`}>{t.s.problem}</Link>
        </aside>
      </div>
    </Site>
  );
}
