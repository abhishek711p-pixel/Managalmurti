"use client";
import { startTransition, useActionState, useEffect, useState } from "react";
import { addNumber, askCode, loginWithCode, saveDetails, type OtpState } from "@/app/shop-actions";
import { fill } from "@/lib/format";
import type { ShopText } from "@/lib/i18n-shop";
import { Field, FormError, useShopForm } from "./form";

type Text = { t: ShopText };
const form = (o: Record<string, string>) => { const d = new FormData(); for (const [k, v] of Object.entries(o)) d.set(k, v); return d; };

/* Mobile number, then the code sent to it. Used to log in, and to add a number to an account. */
function PhoneSteps({ t, next, wait, action, children }: Text & { next: string; wait: number; action: typeof loginWithCode; children?: React.ReactNode }) {
  const [state, ask, asking] = useActionState<OtpState, FormData>(askCode, {});
  const send = (o: Record<string, string>) => startTransition(() => ask(form(o)));
  const [phone, setPhone] = useState("");
  if (state.sent) return <Code key={state.sent.at} t={t} next={next} wait={wait} sent={state.sent} problem={state.errors?.form} asking={asking} action={action} again={() => send({ phone: state.sent!.phone })} other={() => send({ other: "yes" })} />;
  return (
    <>
      <form className="form" noValidate onSubmit={(e) => { e.preventDefault(); send({ phone }); }}>
        <Field label={t.mobile} name="phone" type="tel" inputMode="tel" autoComplete="tel-national" maxLength={16} value={phone} onChange={(e) => setPhone(e.target.value)} error={state.errors?.phone} />
        <FormError>{state.errors?.form}</FormError>
        <div><button className="btn btn-big btn-wide" disabled={asking}>{asking ? t.sendingCode : t.sendCode}</button></div>
      </form>
      {children}
    </>
  );
}
function Code({ t, next, wait, sent, problem, asking, action, again, other }: Text & { next: string; wait: number; sent: NonNullable<OtpState["sent"]>; problem?: string; asking: boolean; action: typeof loginWithCode; again: () => void; other: () => void }) {
  const { errors, busy, props } = useShopForm(action);
  const [left, setLeft] = useState(wait);
  useEffect(() => { const i = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000); return () => clearInterval(i); }, []);
  return (
    <form className="form" {...props}>
      <input type="hidden" name="phone" value={sent.phone} /><input type="hidden" name="next" value={next} />
      <p>{fill(t.codeText, { phone: `+91 ${sent.phone.slice(0, 5)} ${sent.phone.slice(5)}` })} <button type="button" className="text-btn" onClick={other}>{t.changeNumber}</button></p>
      {sent.shown && <p className="test-code">Test mode, no SMS was sent. Your OTP is <b>{sent.shown}</b></p>}
      {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
      <Field label={t.code} name="code" className="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus error={errors.code} />
      <FormError>{problem}</FormError>
      <div><button className="btn btn-big btn-wide" disabled={busy}>{t.verify}</button></div>
      <p>{left > 0 ? <span className="soft">{fill(t.resendIn, { n: left })}</span> : <button type="button" className="text-btn" disabled={asking} onClick={again}>{t.resend}</button>}</p>
    </form>
  );
}

type Ways = { phone: boolean; google: boolean; hints: boolean };
export function Login({ t, next, wait, why, problem, ways }: Text & { next: string; wait: number; why: string; problem?: string; ways: Ways }) {
  const google = ways.google ? <a className="btn btn-line btn-big btn-wide" href={`/api/google?next=${encodeURIComponent(next)}`}>{t.google}</a>
    : ways.hints && <><button type="button" className="btn btn-line btn-big btn-wide" disabled>{t.google}</button><p className="hint">Only you see this: Google starts working after its two keys are added. The steps are in Admin, Settings.</p></>;
  return (
    <div className="narrow">
      <h1 className="mid">{t.loginTitle}</h1>
      {why && <p className="why">{why}</p>}
      <p>{t.loginText}</p>
      {problem && <p className="err" role="alert" style={{ marginTop: 14 }}>{problem}</p>}
      {ways.phone ? <PhoneSteps t={t} next={next} wait={wait} action={loginWithCode}>{google && <div className="other-way"><p className="or"><span>{t.or}</span></p>{google}</div>}</PhoneSteps>
        : google ? <div className="other-way">{google}</div> : <p className="err" style={{ marginTop: 20 }}>{t.noLogin}</p>}
    </div>
  );
}
export function AskName({ t, next, email }: Text & { next: string; email: string }) {
  const { errors, busy, props } = useShopForm(saveDetails);
  return (
    <div className="narrow">
      <h1 className="mid">{t.nameTitle}</h1><p>{t.nameText}</p>
      <form className="form" {...props}><input type="hidden" name="next" value={next} />
        {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
        <Field label={t.fullName} name="name" autoComplete="name" maxLength={80} autoFocus error={errors.name} />
        <Field label={t.email} note={t.optional} name="email" type="email" autoComplete="email" maxLength={120} defaultValue={email} error={errors.email} />
        <div><button className="btn btn-big btn-wide" disabled={busy}>{t.goOn}</button></div>
      </form>
    </div>
  );
}
export function Details({ t, name, email, phone }: Text & { name: string; email: string; phone: string | null }) {
  const { state, errors, busy, props } = useShopForm(saveDetails);
  return (
    <form className="form" {...props}>
      <Field label={t.fullName} name="name" autoComplete="name" maxLength={80} defaultValue={name} error={errors.name} />
      {phone && <Field label={t.mobile} value={phone} readOnly disabled />}
      <Field label={t.email} note={t.optional} name="email" type="email" autoComplete="email" maxLength={120} defaultValue={email} error={errors.email} />
      <div className="save-row"><button className="btn" disabled={busy}>{t.save}</button><span role="status" className="good-text">{state.saved && !busy ? t.saved : ""}</span></div>
    </form>
  );
}
export const AddNumber = ({ t, wait }: Text & { wait: number }) => <details className="fold"><summary>{t.addNumber}</summary><PhoneSteps t={t} next="" wait={wait} action={addNumber} /></details>;
