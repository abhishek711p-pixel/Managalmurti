"use client";
import { cancelMine, findOrder, returnMine } from "@/app/shop-actions";
import type { ShopText } from "@/lib/i18n-shop";
import { Field, FormError, useShopForm } from "./form";

type Who = { no: string; token: string; t: ShopText };
const Hidden = ({ no, token }: { no: string; token: string }) => <><input type="hidden" name="no" value={no} /><input type="hidden" name="token" value={token} /></>;

export function CancelOrder({ no, token, t, paid }: Who & { paid: boolean }) {
  const { errors, busy, props } = useShopForm(cancelMine);
  return (
    <details className="fold"><summary>{t.cancelOrder}</summary>
      <form className="form" {...props}><Hidden no={no} token={token} />
        <p>{t.cancelSure} {paid && t.cancelPaid}</p>
        <Field label={t.cancelWhy} note={t.optional} name="reason" maxLength={300} />
        <FormError>{errors.form}</FormError>
        <div><button className="btn" disabled={busy}>{t.yesCancel}</button></div>
      </form>
    </details>
  );
}
export function ReturnOrder({ no, token, t, till }: Who & { till: string }) {
  const { errors, busy, props } = useShopForm(returnMine);
  return (
    <details className="fold"><summary>{t.returnOrder}</summary>
      <form className="form" {...props}><Hidden no={no} token={token} />
        <p>{till}</p>
        <Field label={t.returnWhy} error={errors.reason}><textarea name="reason" maxLength={500} aria-invalid={Boolean(errors.reason)} /></Field>
        <FormError>{errors.form}</FormError>
        <div><button className="btn" disabled={busy}>{t.returnSend}</button></div>
      </form>
    </details>
  );
}
export function TrackForm({ t }: { t: ShopText }) {
  const { errors, busy, props } = useShopForm(findOrder);
  return (
    <form className="form narrow" {...props}>
      <Field label={t.orderNo} name="no" maxLength={20} autoComplete="off" placeholder="MM1001" />
      <Field label={t.mobile} name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={16} />
      <FormError>{errors.form}</FormError>
      <div><button className="btn" disabled={busy}>{t.find}</button></div>
    </form>
  );
}
