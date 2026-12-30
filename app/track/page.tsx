import type { Metadata } from "next";
import { TrackForm } from "@/components/shop/OrderForms";
import { Site } from "@/components/Site";
import { getText } from "@/lib/i18n";

export const metadata: Metadata = { title: "Track order" };
export default async function Track() {
  const { t } = await getText();
  return <Site><div className="wrap page-head page-gold"><h1>{t.s.track}</h1></div><div className="wrap" style={{ paddingBottom: 96 }}><p>{t.s.trackText}</p><TrackForm t={t.s} /></div></Site>;
}
