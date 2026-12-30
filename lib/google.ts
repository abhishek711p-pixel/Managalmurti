import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { cookieOptions, same, siteUrl } from "./customers";

/* Continue with Google. Off until GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are set. */
const id = () => process.env.GOOGLE_CLIENT_ID ?? "";
const secret = () => process.env.GOOGLE_CLIENT_SECRET ?? "";
export const googleReady = () => Boolean(id() && secret());
export const googleBack = async () => `${await siteUrl()}/api/google/back`;

const COOKIE = "mm_google";
type Trip = { state: string; verifier: string; nonce: string; next: string };

/** Where to send the visitor. Remembers in a cookie what to expect when they come back. */
export async function googleStart(next: string) {
  const word = () => randomBytes(32).toString("base64url");
  const trip: Trip = { state: word(), verifier: word(), nonce: word(), next };
  (await cookies()).set(COOKIE, Buffer.from(JSON.stringify(trip)).toString("base64url"), { ...cookieOptions(600), path: "/api/google" });
  return `${process.env.GOOGLE_AUTH_URL ?? "https://accounts.google.com/o/oauth2/v2/auth"}?${new URLSearchParams({
    client_id: id(), redirect_uri: await googleBack(), response_type: "code", scope: "openid email profile", state: trip.state, nonce: trip.nonce,
    code_challenge: createHash("sha256").update(trip.verifier).digest("base64url"), code_challenge_method: "S256", prompt: "select_account",
  })}`;
}

export async function googleFinish(state: string, code: string): Promise<{ next: string; who: { id: string; name: string; email: string } | null }> {
  const jar = await cookies();
  let trip: Trip | null = null;
  try { trip = JSON.parse(Buffer.from(jar.get(COOKIE)?.value ?? "", "base64url").toString()); } catch { /* no cookie, or an old one */ }
  jar.set(COOKIE, "", { ...cookieOptions(0), path: "/api/google" });
  const next = typeof trip?.next === "string" ? trip.next : "";
  if (!trip || !code || !same(String(trip.state), state)) return { next, who: null };
  const res = await fetch(process.env.GOOGLE_TOKEN_URL ?? "https://oauth2.googleapis.com/token", {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(15_000),
    body: new URLSearchParams({ grant_type: "authorization_code", code, client_id: id(), client_secret: secret(), redirect_uri: await googleBack(), code_verifier: trip.verifier }),
  });
  const said = await res.json().catch(() => ({}));
  if (!res.ok || typeof said.id_token !== "string") throw new Error(`Google answered ${res.status}: ${said.error_description ?? said.error ?? "no token"}`);
  /* the token came straight from Google over https, so its contents can be read without checking a signature */
  const c = JSON.parse(Buffer.from(said.id_token.split(".")[1] ?? "", "base64url").toString());
  if (!["https://accounts.google.com", "accounts.google.com"].includes(c.iss) || c.aud !== id() || c.nonce !== trip.nonce || !(c.exp * 1000 > Date.now()) || !c.sub) throw new Error("Google sent a token that is not for this site");
  const email = c.email_verified === true && typeof c.email === "string" ? c.email.slice(0, 120) : "";
  return { next, who: { id: String(c.sub), name: String(c.name || c.given_name || "").trim().slice(0, 80), email } };
}
