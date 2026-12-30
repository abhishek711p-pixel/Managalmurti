import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { inr } from "@/lib/format";
import { dashboard, orderCounts, releaseUnpaid } from "@/lib/orders";
import { googleReady } from "@/lib/google";
import { showsCodes, smsReady } from "@/lib/otp";
import { onlineReady, testMode, webhookReady } from "@/lib/razorpay";
import { getSettings, listEnquiries, listProducts } from "@/lib/store";
import { SalesChart } from "./SalesChart";

export default async function Today() {
  await requireAdmin();
  await releaseUnpaid();
  const [d, c, products, enquiries, s] = await Promise.all([dashboard(), orderCounts(), listProducts(), listEnquiries(), getSettings()]);
  const live = products.filter((p) => p.live), waiting = enquiries.filter((e) => !e.done);
  const work: [number, string, string][] = [
    [c.placed, "to confirm", "/admin/orders?tab=placed"], [c.confirmed, "to pack", "/admin/orders?tab=confirmed"], [c.packed, "to ship", "/admin/orders?tab=packed"], [c.shipped, "on the way", "/admin/orders?tab=shipped"],
    [c.asked, "returns asked", "/admin/orders?tab=asked"], [c.refunds, "refunds due", "/admin/orders?tab=refunds"], [waiting.length, "enquiries", "/admin/enquiries"],
  ];
  const today = d.days[d.days.length - 1], week = d.days.slice(-7);
  const todo = [
    products.some((p) => p.sample) && ["Replace or delete the sample products. Their names, prices and photos are made up.", "/admin/products"],
    live.length === 0 && ["Put at least one product on the website.", "/admin/products/new"],
    live.some((p) => !p.photos.length) && ["Add photos to products that have none.", "/admin/products"],
    live.some((p) => !p.origin || !p.madeBy) && ["Fill the maker and country of origin on every product. The law asks for both before purchase.", "/admin/products"],
    live.some((p) => p.category === "grocery") && !s.fssai && ["You sell food. Add the FSSAI licence number.", "/admin/settings"],
    live.some((p) => p.food && (!p.ingredients || !p.netQuantity)) && ["Fill the ingredients and net quantity on every food product.", "/admin/products"],
    !(s.registeredName && s.address && s.state && s.phone && s.email) && ["Add the company name, address, state, phone and email.", "/admin/settings"],
    !(s.complaintName && s.complaintPhone && s.complaintEmail) && ["Add the grievance officer with phone and email.", "/admin/settings"],
    !(s.policyPrivacy && s.policyTerms && s.policyReturns && s.policyShipping && s.policyComplaints) && ["Write all five policies.", "/admin/settings"],
    !s.deliveryCharge && ["Set the delivery charge. Until then delivery is free.", "/admin/settings"],
    !s.returnDays && ["Set how many days customers have to ask for a return. Until then they cannot ask on the website.", "/admin/settings"],
    showsCodes() && process.env.NODE_ENV === "production" && ["Login is in test mode: the OTP shows on the screen, so anyone can log in as any number. Remove OTP_SHOW_CODES before real customers come.", "/admin/settings"],
    !smsReady() && !googleReady() && !showsCodes() && ["Customers cannot log in on a live site yet. Set up mobile OTP or Google login.", "/admin/settings"],
    !onlineReady() && ["Add the Razorpay keys to take online payments. Until then only cash on delivery works.", "/admin/settings"],
    onlineReady() && testMode() && ["Razorpay is in test mode. No real money moves.", "/admin/settings"],
    onlineReady() && !webhookReady() && ["Set up the Razorpay webhook, so payments are caught even if a customer closes the page.", "/admin/settings"],
  ].filter(Boolean) as [string, string][];

  return (
    <>
      <h1>Today</h1>
      <div className="work">{work.map(([n, label, href]) => <Link key={label} href={href} className={n ? "has" : undefined}><b>{n}</b><span>{label}</span></Link>)}</div>
      <div className="cols">
        <section>
          <h2>Sales</h2>
          <p className="soft">Today {inr(today.total)}. Last 7 days {inr(week.reduce((n, x) => n + x.total, 0))}. Cancelled and returned orders are left out.</p>
          <SalesChart days={d.days} />
        </section>
        <section>
          <h2>Running low</h2>
          {d.low.length ? <ul className="mini">{d.low.map((l) => <li key={l.id + l.size}><Link href={`/admin/stock?q=${encodeURIComponent(l.name)}`}>{l.name}{l.size && `, ${l.size}`}</Link><b className={l.stock ? undefined : "red"}>{l.stock ? `${l.stock} left` : "Sold out"}</b></li>)}</ul> : <p className="soft">Nothing is below 4 pieces.</p>}
          <h2>Best sellers, 30 days</h2>
          {d.top.length ? <ul className="mini">{d.top.map((x) => <li key={x.product_id}><span>{x.name}</span><b>{x.pieces} sold</b></li>)}</ul> : <p className="soft">No sales yet.</p>}
        </section>
      </div>
      {todo.length > 0 && <section className="todo-box"><h2>To finish before launch</h2><ul className="todo">{todo.map(([text, href]) => <li key={text}><Link href={href}>{text}</Link></li>)}</ul></section>}
    </>
  );
}
