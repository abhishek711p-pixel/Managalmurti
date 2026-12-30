"use client";
import { useTransition } from "react";
import { changeQty, dropCoupon, payWithWallet, useCoupon as applyCoupon } from "@/app/shop-actions";
import { fill, inr } from "@/lib/format";
import { Field, useShopForm } from "./form";

export function LineQty({ id, size, qty, max, t }: { id: string; size: string; qty: number; max: number; t: { less: string; more: string; remove: string; quantity: string } }) {
  const [busy, start] = useTransition();
  const set = (n: number) => start(() => changeQty(id, size, n));
  return (
    <div className="line-qty" aria-busy={busy}>
      <div className="qty" role="group" aria-label={t.quantity}>
        <button type="button" aria-label={t.less} disabled={busy || qty <= 1} onClick={() => set(max > 0 ? Math.min(qty - 1, max) : qty - 1)}>−</button>
        <output aria-live="polite">{qty}</output>
        <button type="button" aria-label={t.more} disabled={busy || qty >= max} onClick={() => set(qty + 1)}>+</button>
      </div>
      <button type="button" className="text-btn" disabled={busy} onClick={() => set(0)}>{t.remove}</button>
    </div>
  );
}

export function CouponBox({ code, problem, t }: { code: string | null; problem?: string; t: { couponLabel: string; couponApply: string; couponDrop: string } }) {
  const { errors, busy, props } = useShopForm(applyCoupon);
  const [dropping, start] = useTransition();
  if (code) return <div className="coupon-on"><span><b>{code}</b>{problem && <span className="err"> {problem}</span>}</span><button type="button" className="text-btn" disabled={dropping} onClick={() => start(() => dropCoupon())}>{t.couponDrop}</button></div>;
  return (
    <form className="coupon" {...props}>
      <Field label={t.couponLabel} name="code" maxLength={30} autoComplete="off" autoCapitalize="characters" error={errors.code} />
      <button className="btn btn-line" disabled={busy}>{t.couponApply}</button>
    </form>
  );
}

/* The spending wallet pays first, the rest by the chosen way. */
export function WalletBox({ on, balance, t }: { on: boolean; balance: number; t: { walletUse: string; walletOff: string; walletHave: string } }) {
  const [busy, start] = useTransition();
  return (
    <label className="wallet-box" aria-busy={busy}>
      <input type="checkbox" checked={on} disabled={busy} onChange={(e) => { const v = e.target.checked; start(() => payWithWallet(v)); }} />
      <span><b>{on ? t.walletOff : t.walletUse}</b><small>{fill(t.walletHave, { amount: inr(balance) })}</small></span>
    </label>
  );
}
