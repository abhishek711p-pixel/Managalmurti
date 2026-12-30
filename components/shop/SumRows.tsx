import { fill, inr } from "@/lib/format";
import type { ShopText } from "@/lib/i18n-shop";

export type Sums = { count: number; mrpTotal: number; subtotal: number; discount: number; coupon: string | null; delivery: number; codFee: number; total: number; memberOff: number; memberPct?: number; walletUse: number };

/* Every charge on its own line, from the bag to the last step. */
export function SumRows({ t, s, fee = 0 }: { t: ShopText; s: Sums; fee?: number }) {
  const saving = s.mrpTotal - s.subtotal + s.discount + s.memberOff;
  return (
    <div>
      <h2 className="sum-title">{t.priceDetails}</h2>
      <dl className="sums">
        <div><dt>{s.count === 1 ? t.itemsMrpOne : fill(t.itemsMrp, { n: s.count })}</dt><dd>{inr(s.mrpTotal)}</dd></div>
        {s.mrpTotal > s.subtotal && <div><dt>{t.offMrp}</dt><dd className="good-text">−{inr(s.mrpTotal - s.subtotal)}</dd></div>}
        {s.discount > 0 && <div><dt>{fill(t.couponOff, { code: s.coupon ?? "" })}</dt><dd className="good-text">−{inr(s.discount)}</dd></div>}
        {s.memberOff > 0 && <div><dt>{s.memberPct ? fill(t.memberOffPct, { n: s.memberPct }) : t.memberOffLine}</dt><dd className="good-text">−{inr(s.memberOff)}</dd></div>}
        <div><dt>{t.delivery}</dt><dd>{s.delivery ? inr(s.delivery) : t.free}</dd></div>
        {fee > 0 && <div><dt>{t.codFee}</dt><dd>{inr(fee)}</dd></div>}
        {s.walletUse > 0 && <div><dt>{t.walletPaid}</dt><dd className="good-text">−{inr(s.walletUse)}</dd></div>}
        <div className="sum-total"><dt>{s.walletUse > 0 ? t.toPay : t.total}<small>{t.allTaxes}</small></dt><dd>{inr(s.total)}</dd></div>
      </dl>
      {saving > 0 && <p className="good-text sum-save">{fill(t.saving, { amount: inr(saving) })}</p>}
    </div>
  );
}
