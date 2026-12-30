"use client";
import Link from "next/link";
import { useState } from "react";
import { submitOrder } from "@/app/shop-actions";
import type { SavedAddress } from "@/lib/customers";
import { inr } from "@/lib/format";
import type { ShopText } from "@/lib/i18n-shop";
import { STATES, type PayMethod } from "@/lib/types";
import { Field, FormError, useShopForm } from "./form";
import { SumRows, type Sums } from "./SumRows";

type Props = {
  t: ShopText; sums: Sums; codAllowed: boolean; online: boolean; ok: boolean; saved: SavedAddress[];
  wallet?: React.ReactNode; only?: string; me: { name: string; phone: string; email: string }; bagList: React.ReactNode; coupon: React.ReactNode;
};

export function CheckoutForm({ t, sums, codAllowed, online, ok, saved, wallet, only, me, bagList, coupon }: Props) {
  const { errors, busy, props } = useShopForm(submitOrder);
  const [address, setAddress] = useState(saved[0]?.id ?? 0);
  const ways: PayMethod[] = [...(online ? ["online" as const] : []), ...(codAllowed ? ["cod" as const] : [])];
  const [chosen, setPay] = useState<PayMethod | null>(null);
  /* nothing is chosen for the customer when there is a real choice */
  const pay = ways.length === 1 ? ways[0] : chosen && ways.includes(chosen) ? chosen : null;
  const fee = pay === "cod" ? sums.codFee : 0;
  const total = sums.subtotal - sums.discount - sums.memberOff + sums.delivery - sums.walletUse + fee;
  const bad = Object.keys(errors).filter((k) => k !== "form").length > 0;

  return (
    <div className="checkout">
      <form className="form" id="checkout" {...props}>
        <input type="hidden" name="seen" value={total} />
        <input type="hidden" name="saved" value={address} />
        <fieldset className="block">
          <legend>{t.whereTo}</legend>
          {saved.length > 0 && (
            <div className="choices">
              {saved.map((a) => (
                <label key={a.id} className="choice"><input type="radio" name="pick" checked={address === a.id} onChange={() => setAddress(a.id)} /><span><b>{a.name}</b> {a.phone}<br />{[a.line, a.area, a.city, a.state].filter(Boolean).join(", ")} {a.pin}</span></label>
              ))}
              <label className="choice"><input type="radio" name="pick" checked={!address} onChange={() => setAddress(0)} /><span><b>{t.newAddress}</b></span></label>
              {address > 0 && errors.pin && <p className="err">{errors.pin}</p>}
            </div>
          )}
          {!address && (
            <>
              <div className="two">
                <Field label={t.fullName} name="name" autoComplete="shipping name" maxLength={80} defaultValue={me.name} error={errors.name} />
                <Field label={t.mobile} name="phone" type="tel" inputMode="tel" autoComplete="shipping tel" maxLength={16} defaultValue={me.phone} error={errors.phone} />
              </div>
              <Field label={t.line} name="line" autoComplete="shipping address-line1" maxLength={200} error={errors.line} />
              <Field label={t.area} note={t.optional} name="area" autoComplete="shipping address-line2" maxLength={120} />
              <div className="three">
                <Field label={t.pin} name="pin" inputMode="numeric" autoComplete="shipping postal-code" maxLength={7} error={errors.pin} />
                <Field label={t.city} name="city" autoComplete="shipping address-level2" maxLength={60} error={errors.city} />
                <Field label={t.state} error={errors.state}><select name="state" autoComplete="shipping address-level1" defaultValue="" aria-invalid={Boolean(errors.state)}><option value="" disabled>{t.chooseState}</option>{(only ? [only] : STATES).map((s) => <option key={s}>{s}</option>)}</select></Field>
              </div>
              <p className="hint">{t.addressKept}</p>
            </>
          )}
          <Field label={t.email} note={t.optional} name="email" type="email" autoComplete="email" maxLength={120} defaultValue={me.email} error={errors.email} />
        </fieldset>

        <fieldset className="block">
          <legend>{t.howPay}</legend>
          <div className="choices">
            {online && <label className="choice"><input type="radio" name="pay" value="online" checked={pay === "online"} onChange={() => setPay("online")} aria-invalid={Boolean(errors.pay)} /><span><b>{t.payOnline}</b><br />{t.payOnlineText}</span></label>}
            {codAllowed ? <label className="choice"><input type="radio" name="pay" value="cod" checked={pay === "cod"} onChange={() => setPay("cod")} aria-invalid={Boolean(errors.pay)} /><span><b>{t.payCod}{sums.codFee > 0 && ` (+${inr(sums.codFee)})`}</b><br />{t.payCodText}</span></label>
              : online && <p className="soft">{t.codNo}</p>}
            {ways.length === 0 && <p className="err">{t.noPay}</p>}
            {errors.pay && <p className="err">{errors.pay}</p>}
          </div>
        </fieldset>
        <Field label={t.orderNote} note={t.optional}><textarea name="note" maxLength={500} style={{ minHeight: 76 }} /></Field>
      </form>

      <aside className="summary">
        {bagList}
        {coupon}
        {wallet}
        <SumRows t={t} s={{ ...sums, total }} fee={fee} />
        <FormError>{errors.form ?? (bad ? t.fixRed : undefined)}</FormError>
        <button className="btn btn-big btn-wide" form="checkout" disabled={busy || !ok || !ways.length}>{busy ? t.placing : `${pay === "online" ? t.placePay : t.place}, ${inr(total)}`}</button>
        <p className="hint">{t.agree} <Link href="/policies/terms" target="_blank">{t.terms}</Link> {t.and} <Link href="/policies/returns" target="_blank">{t.returns}</Link>.</p>
      </aside>
    </div>
  );
}
