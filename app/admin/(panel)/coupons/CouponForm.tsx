"use client";
import { startTransition, useActionState, useState } from "react";
import { submitCoupon } from "../../actions";

export function CouponForm() {
  const [state, action, busy] = useActionState(submitCoupon, {});
  const [kind, setKind] = useState("percent");
  const e = state.errors ?? {};
  const F = (name: string, label: string, hint?: string, type = "text") => <label className="field"><span>{label}</span><input name={name} type={type} inputMode={type === "text" && name !== "code" ? "decimal" : undefined} maxLength={30} aria-invalid={Boolean(e[name])} />{hint && <small>{hint}</small>}{e[name] && <span className="err" role="alert">{e[name]}</span>}</label>;
  return (
    <form className="form" key={state.saved} onSubmit={(ev) => { ev.preventDefault(); const d = new FormData(ev.currentTarget); startTransition(() => action(d)); }}>
      <div className="two">{F("code", "Code", "Letters and numbers, for example DIWALI10")}
        <label className="field"><span>Type</span><select name="kind" value={kind} onChange={(x) => setKind(x.target.value)}><option value="percent">Percent off</option><option value="flat">Rupees off</option></select></label></div>
      <div className="two">{F("value", kind === "percent" ? "Percent" : "Rupees off")}{kind === "percent" ? F("maxOff", "Most it can take off (₹)", "Optional") : F("minTotal", "Smallest order (₹)", "Optional")}</div>
      {kind === "percent" && <div className="two">{F("minTotal", "Smallest order (₹)", "Optional")}{F("endsAt", "Last day", "Optional", "date")}</div>}
      <div className="two">{F("maxUses", "Total uses", "Optional")}{F("perPhone", "Uses per customer", "Optional")}</div>
      {kind === "flat" && <div className="two">{F("endsAt", "Last day", "Optional", "date")}</div>}
      <div className="bar"><button className="btn" disabled={busy}>{busy ? "Saving" : "Make coupon"}</button><span role="status" className="state-on">{state.saved && !busy ? "Coupon is on" : ""}</span></div>
    </form>
  );
}
