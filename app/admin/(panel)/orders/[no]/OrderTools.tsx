"use client";
import { useActionState, useState } from "react";
import { refund } from "../../../actions";

export function CopyText({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return <button type="button" className="quiet" onClick={async () => { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 2000); }}>{done ? "Copied" : "Copy address"}</button>;
}

export function RefundForm({ no, amount, online, stuck }: { no: string; amount: string; online: boolean; stuck: boolean }) {
  const [state, action, busy] = useActionState(refund, {});
  return (
    <section className="next-step"><h2>Refund of {amount} is due</h2>
      {stuck && <p>A refund was started but not finished. Look in the Razorpay dashboard before you record it here.</p>}
      {online && !stuck && <form action={action} className="form"><input type="hidden" name="no" value={no} /><p>This sends {amount} back to the customer through Razorpay. It cannot be undone.</p><div><button className="btn btn-big" disabled={busy}>{busy ? "Sending" : `Refund ${amount}`}</button></div></form>}
      <details open={!online || stuck}><summary>I have refunded it myself</summary><form action={action} className="form"><input type="hidden" name="no" value={no} /><input type="hidden" name="hand" value="yes" /><label className="field"><span>UPI or bank reference</span><input name="ref" maxLength={100} required /></label><div><button className="btn btn-line" disabled={busy}>Record refund</button></div></form></details>
      {state.error && <p className="err" role="alert">{state.error}</p>}
    </section>
  );
}
