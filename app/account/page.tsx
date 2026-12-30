import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { dropAddress, logoutCustomer } from "@/app/shop-actions";
import { ProductCard } from "@/components/ProductCard";
import { AddNumber, Details } from "@/components/shop/AccountForms";
import { AccountTabs } from "@/components/shop/AccountTabs";
import { Site } from "@/components/Site";
import { bagCount } from "@/lib/bag";
import { currentCustomer, listAddresses, savedIds } from "@/lib/customers";
import { fill, inr, shortDay } from "@/lib/format";
import { getText } from "@/lib/i18n";
import type { ShopText } from "@/lib/i18n-shop";
import { balances, member, teamLevels } from "@/lib/network";
import { customerOrders } from "@/lib/orders";
import { RESEND_SECONDS } from "@/lib/otp";
import { listProducts } from "@/lib/store";

export const metadata: Metadata = { title: "Account", robots: { index: false } };

export default async function Account() {
  const me = await currentCustomer();
  if (!me) redirect("/account/login");
  const { t } = await getText();
  const [orders, addresses, ids, all, inBag, m, levels, money] = await Promise.all([customerOrders(me.id), listAddresses(me.id), savedIds(), listProducts({ onlyLive: true }), bagCount(), member(me.id), teamLevels(me.id), balances(me.id)]);
  const team = levels.reduce((n, l) => n + l.n, 0);
  const saved = [...ids].flatMap((id) => all.find((p) => p.id === id) ?? []);
  const name = me.name || t.s.account;
  const how = [me.phone && `+91 ${me.phone}`, me.google && "Google"].filter(Boolean).join(", ");
  const stats: [string, number, string][] = [[t.s.tOrders, orders.length, "#orders"], [t.s.tSaved, saved.length, "#saved"], [t.s.tBag, inBag, "/bag"], [t.s.tAddr, addresses.length, "#addresses"], [t.s.tNetwork, team, "/network"]];

  const orderList = orders.length === 0 ? (
    <div className="acc-empty"><svg viewBox="0 0 24 24" aria-hidden><path d="M5 8h14l1 13H4zM8.5 8V6.5a3.5 3.5 0 0 1 7 0V8" /></svg><p>{t.s.noOrders}</p><Link className="btn" href="/shop">{t.s.goShop}</Link></div>
  ) : (
    <ul className="acc-orders">
      {orders.map((o, i) => {
        const n = o.items.reduce((x, it) => x + it.qty, 0);
        return (
          <li key={o.no} style={{ "--i": i } as React.CSSProperties}><Link href={`/order/${o.no}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <span className="pile">{o.items.slice(0, 3).map((it, x) => (it.photo ? <img key={x} src={`/media/${it.photo}`} alt="" loading="lazy" decoding="async" /> : null))}</span>
            <span className="acc-order-text"><span className={`chip st-${o.status}`}>{t.s[`st_${o.status}` as keyof ShopText]}</span><b>{o.no}</b><span className="soft">{shortDay(o.createdAt)}, {n === 1 ? fill(t.s.orderLineOne, { amount: inr(o.total) }) : fill(t.s.orderLine, { n, amount: inr(o.total) })}</span></span>
            <span className="acc-go">{t.s.viewOrder}</span>
          </Link></li>
        );
      })}
    </ul>
  );
  const savedList = saved.length ? <div className="goods">{saved.map((p) => <ProductCard key={p.id} p={p} />)}</div>
    : <div className="acc-empty"><svg viewBox="0 0 24 24" aria-hidden><path d="M6 4h12v16.5l-6-4.5-6 4.5z" /></svg><p>{t.s.noSavedYet} {t.s.savedEmptyText}</p><Link className="btn" href="/shop">{t.s.goShop}</Link></div>;
  const addressList = addresses.length ? (
    <ul className="acc-addresses">{addresses.map((a) => (
      <li key={a.id}><b>{a.name}</b><span>{a.phone}</span><span>{[a.line, a.area, a.city, a.state].filter(Boolean).join(", ")} {a.pin}</span>
        <form action={dropAddress.bind(null, a.id)}><button className="text-btn">{t.s.remove}</button></form></li>
    ))}</ul>
  ) : <div className="acc-empty"><svg viewBox="0 0 24 24" aria-hidden><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg><p>{t.s.addrHint}</p></div>;
  const details = (
    <div className="acc-details">
      <Details t={t.s} name={me.name} email={me.email} phone={me.phone} />
      {!me.phone && <AddNumber t={t.s} wait={RESEND_SECONDS} />}
      <form action={logoutCustomer} className="acc-out"><button className="btn btn-line">{t.s.logout}</button></form>
    </div>
  );

  return (
    <Site>
      <section className="acc-head">
        <div className="wrap acc-head-in">
          <span className="acc-avatar" aria-hidden>{name.trim().charAt(0).toUpperCase()}</span>
          <div className="acc-who">
            <h1>{me.name ? fill(t.s.hello, { name: me.name.split(" ")[0] }) : t.s.account}</h1>
            <p>{[how && fill(t.s.loggedInAs, { how }), fill(t.s.memberSince, { date: shortDay(new Date(me.joined).toISOString()) })].filter(Boolean).join(". ")}</p>
            {m && <p className="acc-code"><Link href="/network">{fill(t.s.nCodeLabel, { code: m.code })}</Link>{money.cash + money.spend > 0 && <span>{t.s.nCash} {inr(money.cash)}, {t.s.nSpend} {inr(money.spend)}</span>}</p>}
          </div>
          <ul className="acc-stats">{stats.map(([label, n, href], i) => <li key={label} style={{ "--i": i } as React.CSSProperties}><a href={href}><b>{n}</b><span>{label}</span></a></li>)}</ul>
        </div>
      </section>
      <div className="wrap acc-body">
        <AccountTabs tabs={[
          { id: "orders", label: t.s.myOrders, count: orders.length, panel: orderList },
          { id: "saved", label: t.s.savedTitle, count: saved.length, panel: savedList },
          { id: "addresses", label: t.s.addresses, count: addresses.length, panel: addressList },
          { id: "details", label: t.s.details, panel: details },
        ]} />
      </div>
    </Site>
  );
}
