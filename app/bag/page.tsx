import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BagRows } from "@/components/shop/BagRows";
import { CouponBox } from "@/components/shop/BagParts";
import { SumRows } from "@/components/shop/SumRows";
import { Site } from "@/components/Site";
import { myQuote } from "@/lib/bag";
import { currentCustomer } from "@/lib/customers";
import { fill, inr } from "@/lib/format";
import { getText } from "@/lib/i18n";
import { getSettings } from "@/lib/store";

export const metadata: Metadata = { title: "Bag", robots: { index: false } };

export default async function Bag() {
  if (!(await currentCustomer())) redirect("/account/login?next=/bag");
  const { t } = await getText();
  const [b, s] = await Promise.all([myQuote(), getSettings()]);
  const why = b.couponProblem && { unknown: t.s.cUnknown, ended: t.s.cEnded, used: t.s.cUsed, minimum: fill(t.s.cMinimum, { amount: inr(b.couponMin) }) }[b.couponProblem];
  const toFree = b.delivery && b.freeAbove ? b.freeAbove - (b.subtotal - b.discount) : 0;
  return (
    <Site>
      <div className="wrap page-head page-gold"><h1>{b.lines.length ? t.s.bagTitle : t.s.bagEmpty}</h1></div>
      {b.lines.length === 0 ? (
        <div className="wrap" style={{ paddingBottom: 88 }}><p style={{ marginBottom: 20 }}>{t.s.bagEmptyText}</p><Link className="btn" href="/shop">{t.s.goShop}</Link></div>
      ) : (
        <div className="wrap checkout">
          <BagRows lines={b.lines} edit />
          <aside className="summary">
            <CouponBox code={b.coupon} problem={why || undefined} t={{ couponLabel: t.s.couponLabel, couponApply: t.s.couponApply, couponDrop: t.s.couponDrop }} />
            <SumRows t={t.s} s={b} />
            {toFree > 0 && <p className="hint">{fill(t.s.freeMore, { amount: inr(toFree) })}</p>}
            {s.ordersOpen !== "yes" ? <p className="err">{t.s.closed}</p>
              : b.ok ? <Link className="btn btn-big btn-wide" href="/checkout">{t.s.toCheckout}</Link>
                : <p className="err" role="alert">{t.s.pStock}</p>}
          </aside>
        </div>
      )}
    </Site>
  );
}
