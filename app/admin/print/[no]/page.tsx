import { notFound } from "next/navigation";
import { InvoiceSheet } from "@/components/shop/InvoiceSheet";
import { PrintButton } from "@/components/shop/PrintButton";
import { requireAdmin } from "@/lib/auth";
import { inr } from "@/lib/format";
import { getOrder } from "@/lib/orders";
import { getSettings } from "@/lib/store";

export default async function Print({ params, searchParams }: { params: Promise<{ no: string }>; searchParams: Promise<{ what?: string }> }) {
  await requireAdmin();
  const o = await getOrder((await params).no);
  const slip = (await searchParams).what === "slip";
  if (!o || (!slip && !o.invoiceNo)) notFound();
  const s = await getSettings();
  return (
    <main className="sheet-page"><PrintButton label="Print" />
      {slip ? (
        <article className="sheet slip">
          <header><div><h1>{o.no}</h1><p>{o.payMethod === "cod" && o.payStatus === "pending" ? <b>Collect {inr(o.total)} in cash</b> : "Already paid. Collect nothing."}</p></div><div><b>From</b><p>{s.registeredName || "Mangalmurti Network"}<br />{s.address}<br />{s.phone}</p></div></header>
          <div className="slip-to"><b>Deliver to</b><p>{o.name}<br />{[o.address.line, o.address.area].filter(Boolean).join(", ")}<br />{o.address.city}, {o.address.state}<br /><strong>{o.address.pin}</strong><br />{o.phone}</p></div>
          <table><thead><tr><th>Item</th><th>Size</th><th className="num">Qty</th></tr></thead><tbody>{o.items.map((i, n) => <tr key={n}><td>{i.name}</td><td>{i.size}</td><td className="num">{i.qty}</td></tr>)}</tbody></table>
          {o.customerNote && <p>Customer’s note: {o.customerNote}</p>}
        </article>
      ) : <InvoiceSheet o={o} s={s} />}
    </main>
  );
}
