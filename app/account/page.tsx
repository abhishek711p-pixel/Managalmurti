import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { dropAddress, logoutCustomer } from "@/app/shop-actions";
import { AddNumber, Details } from "@/components/shop/AccountForms";
import { Site } from "@/components/Site";
import { currentCustomer, listAddresses } from "@/lib/customers";
import { fill, inr, shortDay } from "@/lib/format";
import { getText } from "@/lib/i18n";
import type { ShopText } from "@/lib/i18n-shop";
import { customerOrders } from "@/lib/orders";
import { RESEND_SECONDS } from "@/lib/otp";

export const metadata: Metadata = { title: "Account", robots: { index: false } };

export default async function Account() {
  const me = await currentCustomer();
  if (!me) redirect("/account/login");
  const { t } = await getText();
  const [orders, addresses] = await Promise.all([customerOrders(me.id), listAddresses(me.id)]);
  return (
    <Site>
      <div className="wrap page-head page-gold"><h1>{me.name ? fill(t.s.hello, { name: me.name.split(" ")[0] }) : t.s.account}</h1></div>
      <div className="wrap checkout">
        <section className="order-main">
          <h2>{t.s.myOrders}</h2>
          {orders.length === 0 && <p>{t.s.noOrders} <Link className="link" href="/shop">{t.s.goShop}</Link></p>}
          <ul className="my-orders">
            {orders.map((o) => {
              const n = o.items.reduce((x, i) => x + i.qty, 0);
              return (
                <li key={o.no}><Link href={`/order/${o.no}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <span className="pile">{o.items.slice(0, 3).map((i, x) => (i.photo ? <img key={x} src={`/media/${i.photo}`} alt="" /> : null))}</span>
                  <span><b>{t.s[`st_${o.status}` as keyof ShopText]}</b>{o.no}, {shortDay(o.createdAt)}<br />{n === 1 ? fill(t.s.orderLineOne, { amount: inr(o.total) }) : fill(t.s.orderLine, { n, amount: inr(o.total) })}</span>
                </Link></li>
              );
            })}
          </ul>
        </section>
        <aside className="summary plain">
          <h2>{t.s.details}</h2>
          <Details t={t.s} name={me.name} email={me.email} phone={me.phone} />
          {!me.phone && <AddNumber t={t.s} wait={RESEND_SECONDS} />}
          <Link className="link" href="/saved">{t.s.savedTitle}</Link>
          <h2>{t.s.addresses}</h2>
          {addresses.length === 0 && <p>{t.s.noAddresses}</p>}
          <ul className="addresses">{addresses.map((a) => <li key={a.id}><span><b>{a.name}</b><br />{[a.line, a.area, a.city, a.state].filter(Boolean).join(", ")} {a.pin}</span><form action={dropAddress.bind(null, a.id)}><button className="text-btn">{t.s.remove}</button></form></li>)}</ul>
          <form action={logoutCustomer}><button className="btn btn-line">{t.s.logout}</button></form>
        </aside>
      </div>
    </Site>
  );
}
