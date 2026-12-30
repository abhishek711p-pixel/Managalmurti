"use client";
import { useState } from "react";
import { joinTeam, moveMoney, savePayoutDetails, withdraw } from "@/app/network-actions";
import type { ShopText } from "@/lib/i18n-shop";
import type { Payout } from "@/lib/network";
import { Field, FormError, useShopForm } from "./form";

export function ShareCode({ link, t }: { link: string; t: ShopText }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* the link stays on screen to copy by hand */ }
  };
  return (
    <div className="share">
      <output className="share-link">{link}</output>
      <div className="share-acts">
        <button type="button" className="btn" onClick={copy}>{copied ? t.nCopied : t.nCopy}</button>
        <a className="btn btn-line" href={`https://wa.me/?text=${encodeURIComponent(t.nShareText.replace("{link}", link))}`} target="_blank" rel="noopener noreferrer">{t.nWhatsapp}</a>
      </div>
    </div>
  );
}

export function JoinForm({ t, code = "" }: { t: ShopText; code?: string }) {
  const { errors, busy, props } = useShopForm(joinTeam);
  return (
    <form className="form net-join" {...props}>
      <Field label={t.nSponsorCode} name="code" defaultValue={code} maxLength={20} autoCapitalize="characters" autoComplete="off" required error={errors.code} />
      <FormError>{errors.form}</FormError>
      <div><button className="btn" disabled={busy}>{t.nJoin}</button></div>
    </form>
  );
}

function MoneyForm({ t, action, label, hint, done }: { t: ShopText; action: typeof withdraw; label: string; hint?: string; done: string }) {
  const { state, errors, busy, props } = useShopForm(action);
  return (
    <form className="form net-money" {...props}>
      <Field label={t.nAmount} name="amount" inputMode="decimal" maxLength={10} required error={errors.amount} hint={hint} />
      <FormError>{errors.form}</FormError>
      <div className="bar"><button className="btn" disabled={busy}>{label}</button>{state.saved && !busy && <span role="status" className="good-text">{done}</span>}</div>
    </form>
  );
}
export const WithdrawForm = ({ t, min }: { t: ShopText; min: string }) => <MoneyForm t={t} action={withdraw} label={t.nWithdraw} hint={t.nMin.replace("{amount}", min)} done={t.nRequested} />;
export const MoveForm = ({ t }: { t: ShopText }) => <MoneyForm t={t} action={moveMoney} label={t.nMove} hint={t.nMoveHint} done={t.nMoved} />;

export function PayoutForm({ t, p }: { t: ShopText; p: Payout }) {
  const { state, errors, busy, props } = useShopForm(savePayoutDetails);
  return (
    <form className="form" {...props}>
      <p className="hint">{t.nPayoutHint}</p>
      <Field label={t.nHolder} name="holder" defaultValue={p.holder} maxLength={80} autoComplete="name" required error={errors.holder} />
      <Field label={t.nUpi} name="upi" defaultValue={p.upi} maxLength={60} autoComplete="off" error={errors.upi} />
      <div className="two">
        <Field label={t.nAccount} name="account" defaultValue={p.account} maxLength={20} inputMode="numeric" autoComplete="off" error={errors.account} />
        <Field label={t.nIfsc} name="ifsc" defaultValue={p.ifsc} maxLength={11} autoCapitalize="characters" autoComplete="off" error={errors.ifsc} />
      </div>
      <Field label={t.nPan} name="pan" defaultValue={p.pan} maxLength={10} autoCapitalize="characters" autoComplete="off" hint={t.nPanHint} error={errors.pan} />
      <FormError>{errors.form}</FormError>
      <div className="bar"><button className="btn" disabled={busy}>{t.save}</button>{state.saved && !busy && <span role="status" className="good-text">{t.nSavedPayout}</span>}</div>
    </form>
  );
}
