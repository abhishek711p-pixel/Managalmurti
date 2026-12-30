import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ProductCard } from "@/components/ProductCard";
import { Site } from "@/components/Site";
import { currentCustomer, savedIds } from "@/lib/customers";
import { getText } from "@/lib/i18n";
import { listProducts } from "@/lib/store";

export const metadata: Metadata = { title: "Saved products", robots: { index: false } };
export default async function Saved() {
  if (!(await currentCustomer())) redirect("/account/login?next=/saved");
  const { t } = await getText();
  const [ids, all] = await Promise.all([savedIds(), listProducts({ onlyLive: true })]);
  const mine = [...ids].flatMap((id) => all.find((p) => p.id === id) ?? []);
  return (
    <Site>
      <div className="wrap page-head page-gold"><h1>{mine.length ? t.s.savedTitle : t.s.savedEmpty}</h1></div>
      <div className="wrap" style={{ paddingBottom: 88 }}>
        {mine.length ? <div className="goods">{mine.map((p) => <ProductCard key={p.id} p={p} />)}</div>
          : <><p style={{ marginBottom: 20 }}>{t.s.savedEmptyText}</p><Link className="btn" href="/shop">{t.s.goShop}</Link></>}
      </div>
    </Site>
  );
}
