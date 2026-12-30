import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { sponsorFromLink } from "@/lib/network";
import { customerByGoogle, signIn, siteUrl } from "@/lib/customers";
import { safePath } from "@/lib/format";
import { googleFinish, googleReady } from "@/lib/google";

export async function GET(req: NextRequest) {
  const site = await siteUrl(), q = req.nextUrl.searchParams;
  let next = "";
  try {
    if (googleReady()) {
      const r = await googleFinish(q.get("state") ?? "", q.get("code") ?? "");
      next = r.next;
      if (r.who) {
        const c = await customerByGoogle(r.who);
        await signIn(c);
        await sponsorFromLink(c.id);
        revalidatePath("/", "layout");
        return NextResponse.redirect(`${site}${c.name ? safePath(next) : `/account/login?next=${encodeURIComponent(safePath(next))}`}`);
      }
    }
  } catch (e) { console.error("Google login did not finish.", e); }
  return NextResponse.redirect(`${site}/account/login?problem=google&next=${encodeURIComponent(safePath(next))}`);
}
