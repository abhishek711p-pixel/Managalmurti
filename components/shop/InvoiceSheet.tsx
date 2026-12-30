import { inr, shortDay } from "@/lib/format";
import type { Order, Settings } from "@/lib/types";
import { taxLines } from "@/lib/words";

/* The same sheet for the customer and the shop. In English, because it is a tax document. */
export function InvoiceSheet({ o, s }: { o: Order; s: Settings }) {
  const comp = Boolean(s.gst) && s.gstScheme === "composition";
  const tax = taxLines(o, s.gst, s.gstScheme);
  const same = !s.state || s.state === o.address.state;
  const taxable = tax?.reduce((n, l) => n + l.taxable, 0) ?? 0, gst = tax?.reduce((n, l) => n + l.tax, 0) ?? 0;
  const half = Math.round(gst / 2);
  return (
    <article className="sheet">
      <header>
        <div>{comp && <p className="sheet-comp">Composition taxable person, not eligible to collect tax on supplies</p>}<h1>{tax ? "Tax invoice" : comp ? "Bill of supply" : "Order receipt"}</h1><p>{o.invoiceNo ?? o.no}<br />{shortDay(o.invoiceAt ?? o.createdAt)}<br />Order {o.no}</p></div>
        <div><p className="sheet-name">{s.registeredName || "Mangalmurti Network"}</p><p className="prose">{s.address}</p>{s.state && <p>{s.state}</p>}{s.gst && <p>GSTIN {s.gst}</p>}<p>{[s.phone, s.email].filter(Boolean).join(", ")}</p></div>
      </header>
      <div className="sheet-to"><b>Deliver to</b><p>{o.name}<br />{[o.address.line, o.address.area].filter(Boolean).join(", ")}<br />{o.address.city}, {o.address.state} {o.address.pin}<br />{o.phone}</p><p>Payment: {o.payMethod === "cod" ? "Cash on delivery" : "Paid online"}{tax && <><br />Place of supply: {o.address.state}</>}</p></div>
      <table>
        <thead><tr><th>Item</th>{tax && <th>HSN</th>}<th className="num">Qty</th><th className="num">Price</th>{tax && <><th className="num">Taxable</th><th className="num">GST</th></>}<th className="num">Amount</th></tr></thead>
        <tbody>
          {(tax ?? o.items.map((i) => ({ ...i, amount: i.price * i.qty, rate: 0, taxable: 0, tax: 0 }))).map((l, n) => (
            <tr key={n}><td>{l.name}{l.size && `, size ${l.size}`}</td>{tax && <td>{l.hsn}</td>}<td className="num">{l.qty}</td><td className="num">{inr(l.price)}</td>{tax && <><td className="num">{inr(l.taxable)}</td><td className="num">{inr(l.tax)} ({l.rate}%)</td></>}<td className="num">{inr(l.amount)}</td></tr>
          ))}
        </tbody>
      </table>
      <dl className="sums">
        {tax ? <>
          <div><dt>Taxable value{o.discount + o.memberOff > 0 && ` (after ${[o.discount > 0 && `coupon of ${inr(o.discount)}`, o.memberOff > 0 && `member price of ${inr(o.memberOff)}`].filter(Boolean).join(" and ")})`}</dt><dd>{inr(taxable)}</dd></div>
          {same ? <><div><dt>CGST</dt><dd>{inr(gst - half)}</dd></div><div><dt>SGST</dt><dd>{inr(half)}</dd></div></> : <div><dt>IGST</dt><dd>{inr(gst)}</dd></div>}
        </> : <>
          {o.discount > 0 && <div><dt>Coupon {o.coupon}</dt><dd>−{inr(o.discount)}</dd></div>}
          {o.memberOff > 0 && <div><dt>Member price</dt><dd>−{inr(o.memberOff)}</dd></div>}
          <div><dt>Delivery</dt><dd>{o.delivery ? inr(o.delivery) : "Free"}</dd></div>
          {o.codFee > 0 && <div><dt>Cash on delivery charge</dt><dd>{inr(o.codFee)}</dd></div>}
        </>}
        <div className="sum-total"><dt>Total</dt><dd>{inr(o.total + o.walletUsed)}</dd></div>
        {o.walletUsed > 0 && <><div><dt>Paid from wallet</dt><dd>−{inr(o.walletUsed)}</dd></div><div><dt>Balance paid</dt><dd>{inr(o.total)}</dd></div></>}
      </dl>
      <p className="hint">Sold and shipped by {s.registeredName || "Mangalmurti Network"}.{(s.complaintName || s.complaintEmail) && ` Complaints: ${[s.complaintName, s.complaintPhone, s.complaintEmail].filter(Boolean).join(", ")}.`}</p>
    </article>
  );
}
