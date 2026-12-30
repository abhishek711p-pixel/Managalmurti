"use server";
import { revalidatePath } from "next/cache";
import { currentCustomer } from "@/lib/customers";
import { fill, inr, paise } from "@/lib/format";
import { getText } from "@/lib/i18n";
import { moveToSpend, requestWithdrawal, rules, savePayout, setSponsor } from "@/lib/network";
import { allow, getSettings } from "@/lib/store";
import type { FormState } from "./shop-actions";

const text = (d: FormData, k: string, max: number) => { const v = d.get(k); return typeof v === "string" ? v.trim().slice(0, max) : ""; };
const refresh = () => revalidatePath("/", "layout");
const rupeesIn = (v: string) => { const n = paise(v); return Number.isNaN(n) || n <= 0 ? null : n; };

export async function joinTeam(_: FormState, d: FormData): Promise<FormState> {
  const me = await currentCustomer();
  const { t } = await getText();
  if (!me) return { errors: { form: t.s.loginFirst } };
  if (!(await allow(`sponsor:${me.id}`, 10, 60))) return { errors: { code: t.s.tooMany } };
  const problem = await setSponsor(me.id, text(d, "code", 30));
  if (problem) return { errors: { code: { unknown: t.s.nUnknown, self: t.s.nSelf, has: t.s.nHas, loop: t.s.nLoop, team: t.s.nTeamHas }[problem] } };
  refresh();
  return { saved: Date.now() };
}

export async function savePayoutDetails(_: FormState, d: FormData): Promise<FormState> {
  const me = await currentCustomer();
  const { t } = await getText();
  if (!me) return { errors: { form: t.s.loginFirst } };
  const holder = text(d, "holder", 80), upi = text(d, "upi", 60).toLowerCase(), account = text(d, "account", 30).replace(/\s/g, ""),
    ifsc = text(d, "ifsc", 20).toUpperCase().replace(/\s/g, ""), pan = text(d, "pan", 20).toUpperCase().replace(/\s/g, "");
  const errors: Record<string, string> = {};
  if (holder.length < 3) errors.holder = t.s.nEHolder;
  if (upi && !/^[a-z0-9._-]{2,}@[a-z][a-z0-9.]{1,}$/.test(upi)) errors.upi = t.s.nEUpi;
  if (account && !/^\d{9,18}$/.test(account)) errors.account = t.s.nEAccount;
  if ((account || ifsc) && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) errors.ifsc = t.s.nEIfsc;
  if (pan && !/^[A-Z]{5}\d{4}[A-Z]$/.test(pan)) errors.pan = t.s.nEPan;
  if (!upi && !account) errors.upi = t.s.nEOne;
  if (Object.keys(errors).length) return { errors };
  await savePayout(me.id, { holder, upi, account, ifsc, pan });
  refresh();
  return { saved: Date.now() };
}

export async function withdraw(_: FormState, d: FormData): Promise<FormState> {
  const me = await currentCustomer();
  const { t } = await getText();
  if (!me) return { errors: { form: t.s.loginFirst } };
  const s = await getSettings();
  if (!rules(s).on) return { errors: { amount: t.s.nClosed } };
  if (!(await allow(`money:${me.id}`, 20, 60))) return { errors: { amount: t.s.tooMany } };
  const amount = rupeesIn(text(d, "amount", 12));
  if (amount === null) return { errors: { amount: t.s.nAmountBad } };
  const problem = await requestWithdrawal(me.id, amount);
  if (problem) return { errors: { amount: { min: fill(t.s.nMin, { amount: inr(rules(s).minWithdraw) }), balance: t.s.nLow, payout: t.s.nNoPayout, amount: t.s.nAmountBad }[problem] } };
  refresh();
  return { saved: Date.now() };
}

export async function moveMoney(_: FormState, d: FormData): Promise<FormState> {
  const me = await currentCustomer();
  const { t } = await getText();
  if (!me) return { errors: { form: t.s.loginFirst } };
  if (!(await allow(`money:${me.id}`, 20, 60))) return { errors: { amount: t.s.tooMany } };
  const amount = rupeesIn(text(d, "amount", 12));
  if (amount === null) return { errors: { amount: t.s.nAmountBad } };
  const problem = await moveToSpend(me.id, amount);
  if (problem) return { errors: { amount: problem === "balance" ? t.s.nLow : t.s.nAmountBad } };
  refresh();
  return { saved: Date.now() };
}
