import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/* Online payments. Off until RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are set. */
const id = () => process.env.RAZORPAY_KEY_ID ?? "";
const secret = () => process.env.RAZORPAY_KEY_SECRET ?? "";
const base = () => process.env.RAZORPAY_API ?? "https://api.razorpay.com/v1";
export const onlineReady = () => Boolean(id() && secret());
export const webhookReady = () => Boolean(process.env.RAZORPAY_WEBHOOK_SECRET);
export const publicKey = id;
export const testMode = () => id().startsWith("rzp_test_");

async function call<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${base()}${path}`, {
    method: body ? "POST" : "GET", cache: "no-store", signal: AbortSignal.timeout(15_000),
    headers: { Authorization: `Basic ${Buffer.from(`${id()}:${secret()}`).toString("base64")}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.description ?? `Razorpay answered ${res.status}`);
  return data as T;
}

export type Payment = { id: string; order_id: string; amount: number; currency: string; status: string };
export const createPayment = (amount: number, receipt: string) =>
  call<{ id: string }>("/orders", { amount, currency: "INR", receipt, capture: "automatic", notes: { order: receipt } });
export const paymentsOf = async (rzOrder: string) => (await call<{ items: Payment[] }>(`/orders/${encodeURIComponent(rzOrder)}/payments`)).items;
export const refundPayment = (payment: string, amount: number, receipt: string) =>
  call<{ id: string }>(`/payments/${encodeURIComponent(payment)}/refund`, { amount, notes: { order: receipt } });

const good = (text: string, sign: string, key: string) => {
  const a = Buffer.from(createHmac("sha256", key).update(text).digest("hex")), b = Buffer.from(sign);
  return Boolean(key) && a.length === b.length && timingSafeEqual(a, b);
};
export const signatureOk = (rzOrder: string, payment: string, sign: string) => good(`${rzOrder}|${payment}`, sign, secret());
export const webhookOk = (raw: string, sign: string) => good(raw, sign, process.env.RAZORPAY_WEBHOOK_SECRET ?? "");
