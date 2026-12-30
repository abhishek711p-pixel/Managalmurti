import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CouponBox, WalletBox } from "@/components/shop/BagParts";
import { BagRows } from "@/components/shop/BagRows";
import { CheckoutForm } from "@/components/shop/CheckoutForm";
import { Site } from "@/components/Site";
import { myQuote } from "@/lib/bag";
import { currentCustomer, listAddresses } from "@/lib/customers";
import { getText } from "@/lib/i18n";
import { onlineReady } from "@/lib/razorpay";
import { getSettings } from "@/lib/store";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function Checkout() {
  const { t } = await getText();
  const me = await currentCustomer();
  if (!me) redirect("/account/login?next=/checkout");
  const [b, s, saved] = await Promise.all([myQuote(), getSettings(), listAddresses(me.id)]);
  if (!b.lines.length || s.ordersOpen !== "yes") redirect("/bag");
  const { count, mrpTotal, subtotal, discount, coupon, delivery, codFee, total, memberOff, memberPct, walletUse } = b;
  return (
    <Site>
      <div className="wrap page-head page-gold"><h1>{t.s.checkout}</h1></div>
      <div className="wrap">
        <CheckoutForm t={t.s} sums={{ count, mrpTotal, subtotal, discount, coupon, delivery, codFee, total, memberOff, memberPct, walletUse }}
          wallet={b.wallet > 0 ? <WalletBox on={b.useWallet} balance={b.wallet} t={{ walletUse: t.s.walletUse, walletOff: t.s.walletOff, walletHave: t.s.walletHave }} /> : null} codAllowed={b.codAllowed} online={onlineReady()} ok={b.ok} saved={saved} only={s.gstScheme === "composition" && s.state ? s.state : undefined}
          me={{ name: me.name, phone: me.phone ?? "", email: me.email }}
          bagList={<><BagRows lines={b.lines} />{!b.ok && <p className="err" role="alert">{t.s.pStock} <Link className="link" href="/bag">{t.s.viewBag}</Link></p>}</>}
          coupon={<CouponBox code={b.discount ? b.coupon : null} t={{ couponLabel: t.s.couponLabel, couponApply: t.s.couponApply, couponDrop: t.s.couponDrop }} />} />
      </div>
    </Site>
  );
}
