"use client";
import { startTransition, useActionState } from "react";
import { sendEnquiry, type EnquiryState } from "@/app/actions";
import { day, fill } from "@/lib/format";
import type { EnquiryType } from "@/lib/types";

type Labels = Record<"name" | "mobile" | "city" | "message" | "optional" | "send" | "sending" | "sentTitle" | "sentText" | "consent", string> & Partial<Record<"orderNo" | "copyTitle" | "copyText", string>>;

export function EnquiryForm({ type, product = "", order = "", labels: t, askCity = false }: { type: EnquiryType; product?: string; order?: string; labels: Labels; askCity?: boolean }) {
  const [state, action, busy] = useActionState<EnquiryState, FormData>(sendEnquiry, {});

  if (state.copy) {
    const c = state.copy;
    return <div className="done" role="status"><h3>{fill(t.copyTitle ?? "", { no: c.no })}</h3><p>{t.copyText}</p><blockquote className="prose">{c.text}</blockquote><p className="soft">{day(c.at)}</p></div>;
  }
  if (state.sent) {
    return <div className="done" role="status"><h3>{t.sentTitle}</h3><p>{t.sentText}</p></div>;
  }
  const err = state.errors ?? {};
  return (
    <form
      className="form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
    >
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="product" value={product} />
      <div className="trap" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <label className="field"><span>{t.name}</span>
        <input name="name" autoComplete="name" maxLength={80} required aria-invalid={!!err.name} />
        {err.name && <span className="err" role="alert">{err.name}</span>}
      </label>
      <label className="field"><span>{t.mobile}</span>
        <input name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={16} required aria-invalid={!!err.phone} />
        {err.phone && <span className="err" role="alert">{err.phone}</span>}
      </label>
      {askCity && (
        <label className="field"><span>{t.city}</span>
          <input name="city" autoComplete="address-level2" maxLength={80} required aria-invalid={!!err.city} />
          {err.city && <span className="err" role="alert">{err.city}</span>}
        </label>
      )}
      {t.orderNo && <label className="field"><span>{t.orderNo} <small>({t.optional})</small></span><input name="orderNo" defaultValue={order} maxLength={20} autoComplete="off" /></label>}
      {type === "complaint" ? (
        <label className="field"><span>{t.message}</span><textarea name="message" maxLength={3000} aria-invalid={!!err.message} />{err.message && <span className="err" role="alert">{err.message}</span>}</label>
      ) : <label className="field"><span>{t.message} <small>({t.optional})</small></span><textarea name="message" maxLength={1000} /></label>}
      {err.form && <p className="err" role="alert">{err.form}</p>}
      <div><button className="btn" disabled={busy}>{busy ? t.sending : t.send}</button></div>
      <p className="hint">{t.consent}</p>
    </form>
  );
}
