import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const COOKIE = "mm_admin";
const HOURS = 12;

const secret = () => process.env.SESSION_SECRET ?? "";
export const adminIsConfigured = () => (process.env.ADMIN_PASSWORD ?? "").length >= 10 && secret().length >= 24;

const hash = (v: string) => createHash("sha256").update(v).digest();
/* The password is part of the signature, so changing it signs everyone out. */
const sign = (exp: string) =>
  createHmac("sha256", `${secret()}:${process.env.ADMIN_PASSWORD}`).update(exp).digest("hex");

export const passwordMatches = (given: string) =>
  adminIsConfigured() && timingSafeEqual(hash(given), hash(process.env.ADMIN_PASSWORD!));

export async function startSession() {
  const exp = String(Date.now() + HOURS * 3600_000);
  (await cookies()).set(COOKIE, `${exp}.${sign(exp)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1",
    path: "/",
    maxAge: HOURS * 3600,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function isAdmin() {
  if (!adminIsConfigured()) return false;
  const [exp, mac] = ((await cookies()).get(COOKIE)?.value ?? "").split(".");
  if (!exp || !mac || !(Number(exp) > Date.now())) return false;
  return timingSafeEqual(hash(mac), hash(sign(exp)));
}

/* Called at the top of every admin page and every admin action. */
export async function requireAdmin() {
  if (!(await isAdmin())) redirect("/admin/login");
}
