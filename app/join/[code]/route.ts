import { NextResponse, type NextRequest } from "next/server";
import { siteUrl } from "@/lib/customers";
import { cleanCode, REF_COOKIE, sponsorByCode } from "@/lib/network";

/* A member's share link. The code waits in a cookie until the visitor makes an account. */
export async function GET(_: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const code = cleanCode((await params).code);
  const site = await siteUrl();
  const sponsor = code ? await sponsorByCode(code) : null;
  const res = NextResponse.redirect(`${site}${sponsor ? `/account/login?join=${sponsor.code}&next=/network` : "/"}`);
  if (sponsor) res.cookies.set(REF_COOKIE, sponsor.code, { httpOnly: true, sameSite: "lax", secure: site.startsWith("https"), path: "/", maxAge: 30 * 86400 });
  return res;
}
