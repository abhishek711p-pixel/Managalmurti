"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { askPayment, finishPayment, startPayment } from "@/app/shop-actions";

type Done = { razorpay_payment_id: string; razorpay_signature: string };
type Rzp = new (o: Record<string, unknown>) => { open: () => void };
const SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";

const load = () => new Promise<Rzp>((ok, no) => {
  const w = window as unknown as { Razorpay?: Rzp };
  if (w.Razorpay) return ok(w.Razorpay);
  const s = document.createElement("script");
  s.src = SCRIPT;
  s.onload = () => (w.Razorpay ? ok(w.Razorpay) : no(new Error("Razorpay did not start")));
  s.onerror = () => { s.remove(); no(new Error("Razorpay did not load")); };
  document.head.append(s);
});

export function PayNow({ no, token, auto, t }: { no: string; token: string; auto: boolean; t: { pay: string; opening: string; fail: string; wait: string } }) {
  const [state, setState] = useState<"idle" | "opening" | "failed" | "waiting">("idle");
  const router = useRouter();
  const opened = useRef(false);

  const open = useCallback(async () => {
    setState("opening");
    try {
      const [Razorpay, p] = await Promise.all([load(), startPayment(no, token)]);
      if (!p) { setState("failed"); return; }
      new Razorpay({
        key: p.key, order_id: p.order, amount: p.amount, currency: "INR", name: "Mangalmurti Network", description: no,
        prefill: { name: p.name, contact: `+91${p.phone}`, email: p.email }, theme: { color: "#14304a" }, timeout: 900,
        handler: async (r: Done) => {
          setState("waiting");
          if (await finishPayment(no, token, r.razorpay_payment_id, r.razorpay_signature)) router.replace(`/order/${no}?k=${token}`);
        },
        modal: { ondismiss: () => { setState("failed"); void askPayment(no, token); } },
      }).open();
    } catch (e) { console.error(e); setState("failed"); }
  }, [no, token, router]);

  useEffect(() => { if (auto && !opened.current) { opened.current = true; void open(); } }, [auto, open]);
  /* covers a phone that closed the payment page before telling us */
  useEffect(() => {
    let left = 20;
    const ask = setInterval(() => { if (left-- <= 0) return clearInterval(ask); if (!document.hidden) void askPayment(no, token); }, 15_000);
    return () => clearInterval(ask);
  }, [no, token]);

  return (
    <div className="pay-now">
      <button type="button" className="btn btn-big" disabled={state === "opening" || state === "waiting"} onClick={open}>{state === "opening" ? t.opening : t.pay}</button>
      <p role="status" className={state === "failed" ? "err" : undefined}>{state === "failed" ? t.fail : state === "waiting" ? t.wait : ""}</p>
    </div>
  );
}
