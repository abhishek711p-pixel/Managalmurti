import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AskName, Login } from "@/components/shop/AccountForms";
import { Site } from "@/components/Site";
import { currentCustomer } from "@/lib/customers";
import { fill, safePath } from "@/lib/format";
import { googleReady } from "@/lib/google";
import { getText } from "@/lib/i18n";
import { sponsorByCode } from "@/lib/network";
import { phoneLoginReady, RESEND_SECONDS } from "@/lib/otp";

export const metadata: Metadata = { title: "Log in", robots: { index: false } };
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; problem?: string; join?: string }> }) {
  const q = await searchParams, next = safePath(typeof q.next === "string" ? q.next : "");
  const me = await currentCustomer();
  if (me?.name) redirect(next);
  const { t } = await getText();
  const sponsor = typeof q.join === "string" ? await sponsorByCode(q.join) : null;
  const why = sponsor ? fill(t.s.joinBanner, { name: sponsor.name || sponsor.code, code: sponsor.code }) : /[?&]do=(bag|buy)\b/.test(next) ? t.s.whyBag : /[?&]save=/.test(next) || next === "/saved" ? t.s.whySaved : next === "/checkout" ? t.s.whyCheckout : next === "/bag" ? t.s.whyBagPage : "";
  return (
    <Site><div className="wrap" style={{ paddingBlock: "56px 96px" }}>
      {me ? <AskName t={t.s} next={next} email={me.email} />
        : <Login t={t.s} next={next} wait={RESEND_SECONDS} why={why} problem={q.problem === "google" ? t.s.eGoogle : undefined} ways={{ phone: phoneLoginReady(), google: googleReady(), hints: process.env.NODE_ENV !== "production" }} />}
    </div></Site>
  );
}
