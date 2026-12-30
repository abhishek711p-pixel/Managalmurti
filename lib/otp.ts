import "server-only";
import { randomInt } from "node:crypto";
import { mac, same } from "./customers";
import { sql } from "./db";

/*
  Login codes by SMS, sent through MSG91. Off until MSG91_AUTH_KEY and MSG91_TEMPLATE_ID are set.
  While developing without those keys, the code is shown on the page instead.
  OTP_SHOW_CODES=1 does the same on a live site, for a review link only: then anyone can log in as any number.
*/
const key = () => process.env.MSG91_AUTH_KEY ?? "";
const template = () => process.env.MSG91_TEMPLATE_ID ?? "";
export const smsReady = () => Boolean(key() && template());
export const showsCodes = () => !smsReady() && (process.env.NODE_ENV !== "production" || process.env.OTP_SHOW_CODES === "1");
export const phoneLoginReady = () => smsReady() || showsCodes();

export const RESEND_SECONDS = 30;
const MINUTES = 10;
const TRIES = 5;

async function send(phone: string, code: string) {
  const q = new URLSearchParams({ template_id: template(), mobile: `91${phone}`, otp: code, otp_expiry: String(MINUTES) });
  const res = await fetch(`${process.env.MSG91_API ?? "https://control.msg91.com/api/v5"}/otp?${q}`, {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(15_000), headers: { authkey: key(), "content-type": "application/json" }, body: "{}",
  });
  const said = await res.json().catch(() => ({}));
  /* MSG91 answers 200 even for a wrong template, so the text has to be read */
  if (!res.ok || said.type !== "success") throw new Error(`MSG91 answered ${res.status}: ${said.message ?? "no reason given"}`);
}

export async function sendCode(phone: string): Promise<{ shown?: string } | { problem: "wait" | "failed" }> {
  const code = String(randomInt(1_000_000)).padStart(6, "0");
  const fresh = await sql(
    `insert into otps (phone, hash, expires_at) values ($1, $2, now() + make_interval(mins => $3::int))
     on conflict (phone) do update set hash = excluded.hash, tries = 0, sent_at = now(), expires_at = excluded.expires_at
     where otps.sent_at < now() - make_interval(secs => $4::int) returning phone`, [phone, mac(`otp:${phone}:${code}`), MINUTES, showsCodes() ? 0 : RESEND_SECONDS]);
  if (!fresh.length) return { problem: "wait" };
  if (showsCodes()) return { shown: code };
  try { await send(phone, code); return {}; }
  catch (e) {
    console.error("The login code could not be sent.", e);
    await sql("delete from otps where phone = $1", [phone]);
    return { problem: "failed" };
  }
}

/** True once for the right code. Five wrong tries and a new code is needed. */
export async function codeIsRight(phone: string, code: string) {
  const [o] = await sql<{ hash: string }>("update otps set tries = tries + 1 where phone = $1 and expires_at > now() and tries < $2 returning hash", [phone, TRIES]);
  if (!o || !same(o.hash, mac(`otp:${phone}:${code}`))) return false;
  return (await sql("delete from otps where phone = $1 and hash = $2 returning phone", [phone, o.hash])).length > 0;
}
