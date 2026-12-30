import { NextResponse, type NextRequest } from "next/server";
import { googleReady, googleStart } from "@/lib/google";
import { safePath } from "@/lib/format";
import { siteUrl } from "@/lib/customers";

export async function GET(req: NextRequest) {
  if (!googleReady()) return NextResponse.redirect(`${await siteUrl()}/account/login`);
  return NextResponse.redirect(await googleStart(safePath(req.nextUrl.searchParams.get("next") ?? "")));
}
