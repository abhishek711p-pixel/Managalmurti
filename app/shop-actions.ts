"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { bagId, delivers, myQuote, putInBag, setBagCoupon, setUseWallet, takeFromBag } from "@/lib/bag";
import { sponsorFromLink } from "@/lib/network";
import { addPhone, currentCustomer, customerByPhone, forgetAddress, listAddresses, rememberAddress, setSaved, signIn, signOut, updateCustomer, visitor } from "@/lib/customers";
import { fill, indianMobile, inr, safePath } from "@/lib/format";
import { getText } from "@/lib/i18n";
import { checkPayment, customerCanCancel, getOrder, markPaid, moveOrder, placeOrder, preparePayment, returnUntil } from "@/lib/orders";
import { codeIsRight, phoneLoginReady, RESEND_SECONDS, sendCode } from "@/lib/otp";
import { publicKey, signatureOk } from "@/lib/razorpay";
import { allow, getSettings } from "@/lib/store";
import { MAX_QTY, STATES, type Address, type Order } from "@/lib/types";

const text = (d: FormData, k: string, max: number) => { const v = d.get(k); return typeof v === "string" ? v.replace(/\r\n/g, "\n").trim().slice(0, max) : ""; };
const refresh = () => revalidatePath("/", "layout");
const mailOk = (v: string) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
type Errors = Record<string, string>;
export type FormState = { errors?: Errors; saved?: number };
export type OtpState = FormState & { sent?: { phone: string; at: number; shown?: string } };

/* ---------- bag ---------- */
export async function addToBag(productId: string, size: string, qty: number): Promise<{ ok: boolean; message?: string; login?: boolean }> {
  const { t } = await getText();
  if (!(await currentCustomer())) return { ok: false, login: true };
  const r = await putInBag(String(productId).slice(0, 60), String(size).slice(0, 40), Math.min(MAX_QTY, Math.max(1, Math.floor(Number(qty)) || 1)));
  if (!r) return { ok: false, message: t.s.gone };
  refresh();
  if (!r.qty) return { ok: false, message: t.out };
  return { ok: true, message: r.short ? fill(t.s.onlySome, { n: r.qty }) : undefined };
}
export async function changeQty(productId: string, size: string, qty: number) {
  const n = Math.floor(Number(qty)) || 0;
  if (n < 1) await takeFromBag(String(productId), String(size)); else await putInBag(String(productId), String(size), Math.min(MAX_QTY, n), true);
  refresh();
}
export async function useCoupon(_: FormState, d: FormData): Promise<FormState> {
  const { t } = await getText();
  const code = text(d, "code", 30).toUpperCase().replace(/\s/g, "");
  if (!code) return { errors: { code: t.s.cUnknown } };
  if (!(await allow(`coupon:${await visitor()}`, 20, 60))) return { errors: { code: t.s.tooMany } };
  await setBagCoupon(code);
  const q = await myQuote();
  if (q.couponProblem) {
    await setBagCoupon(null);
    return { errors: { code: { unknown: t.s.cUnknown, ended: t.s.cEnded, used: t.s.cUsed, minimum: fill(t.s.cMinimum, { amount: inr(q.couponMin) }) }[q.couponProblem] } };
  }
  refresh();
  return { saved: Date.now() };
}
export async function dropCoupon() { await setBagCoupon(null); refresh(); }
export async function payWithWallet(on: boolean) { if (await currentCustomer()) { await setUseWallet(Boolean(on)); refresh(); } }

export async function checkPin(pin: string): Promise<{ ok: boolean; message: string }> {
  const { t } = await getText();
  if (!/^[1-9]\d{5}$/.test(pin)) return { ok: false, message: t.s.ePin };
  const s = await getSettings();
  if (!delivers(pin, s)) return { ok: false, message: t.s.ePinNo };
  return { ok: true, message: [t.s.pinYes, s.deliveryDays && fill(t.s.pinDays, { days: s.deliveryDays }), s.codOn === "yes" && t.s.codYes].filter(Boolean).join(" ") };
}

/* ---------- saved products ---------- */
export async function saveProduct(productId: string, on: boolean): Promise<{ login?: boolean }> {
  const c = await currentCustomer();
  if (!c) return { login: true };
  await setSaved(c.id, String(productId).slice(0, 60), Boolean(on));
  refresh();
  return {};
}

/* ---------- checkout ---------- */
export async function submitOrder(_: FormState, d: FormData): Promise<FormState> {
  const { t, lang } = await getText();
  const s = await getSettings();
  const customer = await currentCustomer();
  if (!customer) redirect("/account/login?next=/checkout");
  const errors: Errors = {};
  let address: Address | undefined;
  const savedId = Number(text(d, "saved", 12));
  if (savedId) {
    const a = (await listAddresses(customer.id)).find((x) => x.id === savedId);
    if (a) address = { name: a.name, phone: a.phone, line: a.line, area: a.area, city: a.city, state: a.state, pin: a.pin };
  }
  if (!address) {
    const phone = indianMobile(text(d, "phone", 20));
    address = { name: text(d, "name", 80), phone: phone ?? "", line: text(d, "line", 200), area: text(d, "area", 120), city: text(d, "city", 60), state: text(d, "state", 60), pin: text(d, "pin", 10).replace(/\s/g, "") };
    if (address.name.length < 2) errors.name = t.s.eName;
    if (!phone) errors.phone = t.s.ePhone;
    if (address.line.length < 4) errors.line = t.s.eLine;
    if (address.city.length < 2) errors.city = t.s.eCity;
    if (!STATES.includes(address.state)) errors.state = t.s.eState;
    if (!/^[1-9]\d{5}$/.test(address.pin)) errors.pin = t.s.ePin;
  }
  if (!errors.pin && !delivers(address.pin, s)) errors.pin = t.s.ePinNo;
  if (s.gstScheme === "composition" && s.state && address.state !== s.state) errors[savedId && !errors.state ? "form" : "state"] = fill(t.s.eStateOnly, { state: s.state });
  const email = text(d, "email", 120);
  if (!mailOk(email)) errors.email = t.s.eEmail;
  const pay = text(d, "pay", 10);
  if (pay !== "cod" && pay !== "online") errors.pay = t.s.ePay;
  if (Object.keys(errors).length || (pay !== "cod" && pay !== "online")) return { errors };
  if (!(await allow(`order:${address.phone}`, 6, 60)) || !(await allow(`order-from:${await visitor()}`, 20, 60))) return { errors: { form: t.s.tooMany } };

  const bag = await bagId();
  if (!bag) return { errors: { form: t.s.pEmpty } };
  const r = await placeOrder({ bag, customerId: customer.id, pay, address, email, note: text(d, "note", 500), lang, seen: Number(text(d, "seen", 12)) });
  if ("problem" in r) {
    refresh();
    return { errors: { form: { empty: t.s.pEmpty, stock: t.s.pStock, changed: t.s.pChanged, cod: t.s.pCod, online: t.s.pOnline, closed: t.s.closed, coupon: t.s.cUsed }[r.problem] } };
  }
  /* kept for next time: the address, and a name or email the account did not have */
  await rememberAddress(customer.id, address);
  if (!customer.name || !customer.email) await updateCustomer(customer.id, customer.name || address.name, customer.email || email);
  refresh();
  redirect(`/order/${r.no}?k=${r.token}${pay === "online" ? "&pay=1" : ""}`);
}

/* ---------- one order ---------- */
/** The order, when the visitor holds its private link or owns it. */
async function myOrder(no: string, token: string): Promise<Order | null> {
  const o = await getOrder(String(no).slice(0, 20));
  if (!o) return null;
  if (token && o.token === token) return o;
  const c = await currentCustomer();
  return c && o.customerId === c.id ? o : null;
}
export async function startPayment(no: string, token: string): Promise<{ key: string; order: string; amount: number; name: string; phone: string; email: string } | null> {
  const o = await myOrder(no, token);
  if (o?.status !== "pending_payment") return null;
  try { return { key: publicKey(), order: await preparePayment(o), amount: o.total, name: o.name, phone: o.phone, email: o.email }; }
  catch (e) { console.error("Razorpay order could not be made", e); return null; }
}
export async function finishPayment(no: string, token: string, payment: string, sign: string) {
  const o = await myOrder(no, token);
  /* the Razorpay order number comes from our database, never from the browser */
  if (!o?.rzOrder || !signatureOk(o.rzOrder, String(payment), String(sign))) return false;
  const done = await markPaid(o.rzOrder, String(payment), null);
  refresh();
  return done;
}
export async function askPayment(no: string, token: string) {
  const o = await myOrder(no, token);
  if (o?.status !== "pending_payment" || !o.rzOrder) return;
  try { if (await checkPayment(o.rzOrder)) refresh(); } catch (e) { console.error("Payment could not be checked", e); }
}
export async function cancelMine(_: FormState, d: FormData): Promise<FormState> {
  const { t } = await getText();
  const o = await myOrder(text(d, "no", 20), text(d, "token", 60));
  const done = o && customerCanCancel(o) && (await moveOrder(o.no, "cancelled", { by: "customer", reason: text(d, "reason", 300) }));
  refresh();
  return done ? { saved: Date.now() } : { errors: { form: t.s.changedMeanwhile } };
}
export async function returnMine(_: FormState, d: FormData): Promise<FormState> {
  const { t } = await getText();
  const reason = text(d, "reason", 500);
  if (reason.length < 4) return { errors: { reason: t.s.eReason } };
  const o = await myOrder(text(d, "no", 20), text(d, "token", 60));
  const done = o && returnUntil(o, Number((await getSettings()).returnDays)) && (await moveOrder(o.no, "return_requested", { by: "customer", reason }));
  refresh();
  return done ? { saved: Date.now() } : { errors: { form: t.s.changedMeanwhile } };
}
export async function findOrder(_: FormState, d: FormData): Promise<FormState> {
  const { t } = await getText();
  if (!(await allow(`track:${await visitor()}`, 10, 60))) return { errors: { form: t.s.tooMany } };
  const typed = text(d, "no", 20).toUpperCase().replace(/[\s#]/g, "");
  const phone = indianMobile(text(d, "phone", 20));
  const o = phone ? await getOrder(/^\d+$/.test(typed) ? `MM${typed}` : typed) : null;
  if (!o || o.phone !== phone) return { errors: { form: t.s.notFound } };
  redirect(`/order/${o.no}?k=${o.token}`);
}

/* ---------- account ---------- */
/** Sends a code to a mobile number, for logging in or for adding the number to an account. */
export async function askCode(was: OtpState, d: FormData): Promise<OtpState> {
  const { t } = await getText();
  if (text(d, "other", 5)) return {};
  const phone = indianMobile(text(d, "phone", 20));
  if (!phone) return { errors: { phone: t.s.ePhone } };
  if (!phoneLoginReady()) return { errors: { form: t.s.noLogin } };
  const again = was.sent?.phone === phone ? { sent: was.sent } : {};
  /* the last limit is for the whole shop, so nobody can run up the SMS bill */
  if (!(await allow(`otp:${phone}`, 6, 60)) || !(await allow(`otp-from:${await visitor()}`, 20, 60)) || !(await allow("otp-all", 1000, 1440))) return { ...again, errors: { form: t.s.tooMany } };
  const r = await sendCode(phone);
  /* a code sent a moment ago is still good, so let them type it */
  if ("problem" in r && r.problem === "wait" && !again.sent) return { sent: { phone, at: Date.now() } };
  if ("problem" in r) return { ...again, errors: { form: r.problem === "wait" ? fill(t.s.eWait, { n: RESEND_SECONDS }) : t.s.eSms } };
  return { sent: { phone, at: Date.now(), shown: r.shown } };
}
async function provenPhone(d: FormData): Promise<{ phone: string } | { errors: Errors }> {
  const { t } = await getText();
  const phone = indianMobile(text(d, "phone", 20)), code = text(d, "code", 12).replace(/\D/g, "");
  if (!phone || code.length !== 6) return { errors: { code: t.s.eCode } };
  if (!(await allow(`code-from:${await visitor()}`, 40, 60))) return { errors: { code: t.s.tooMany } };
  return (await codeIsRight(phone, code)) ? { phone } : { errors: { code: t.s.eCode } };
}
export async function loginWithCode(_: FormState, d: FormData): Promise<FormState> {
  const p = await provenPhone(d);
  if ("errors" in p) return p;
  const c = await customerByPhone(p.phone);
  await signIn(c);
  await sponsorFromLink(c.id);
  refresh();
  const next = safePath(text(d, "next", 300));
  redirect(c.name ? next : `/account/login?next=${encodeURIComponent(next)}`);
}
export async function addNumber(_: FormState, d: FormData): Promise<FormState> {
  const { t } = await getText();
  const me = await currentCustomer();
  if (!me) redirect("/account/login");
  const p = await provenPhone(d);
  if ("errors" in p) return p;
  if (!(await addPhone(me.id, p.phone))) return { errors: { code: t.s.ePhoneTaken } };
  refresh();
  return { saved: Date.now() };
}
export async function logoutCustomer() { await signOut(); refresh(); redirect("/"); }
export async function saveDetails(_: FormState, d: FormData): Promise<FormState> {
  const { t } = await getText();
  const c = await currentCustomer();
  if (!c) redirect("/account/login");
  const name = text(d, "name", 80), email = text(d, "email", 120), errors: Errors = {};
  if (name.length < 2) errors.name = t.s.eName;
  if (!mailOk(email)) errors.email = t.s.eEmail;
  if (Object.keys(errors).length) return { errors };
  await updateCustomer(c.id, name, email);
  refresh();
  const next = text(d, "next", 300);
  if (next) redirect(safePath(next));
  return { saved: Date.now() };
}
export async function dropAddress(id: number) {
  const c = await currentCustomer();
  if (c) await forgetAddress(c.id, Number(id));
  refresh();
}
