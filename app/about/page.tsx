import type { Metadata } from "next";
import { Site } from "@/components/Site";
import { getText } from "@/lib/i18n";
import { getSettings } from "@/lib/store";

export const metadata: Metadata = { title: "About us" };

export default async function About() {
  const { t, pick } = await getText();
  const s = await getSettings();
  const parts = [[t.mission, pick(s.missionEn, s.missionHi)], [t.vision, pick(s.visionEn, s.visionHi)]].filter(([, text]) => text);
  return (
    <Site>
      <div className="wrap page-head page-gold" style={{ paddingBottom: 80, marginBottom: 0 }}>
        <h1>{t.aboutTitle}</h1>
        <p className="prose measure" style={{ fontSize: 21, marginTop: 20 }}>{pick(s.aboutEn, s.aboutHi)}</p>
        {parts.map(([title, text]) => <section key={title} style={{ marginTop: 48 }}><h2>{title}</h2><p className="prose measure">{text}</p></section>)}
      </div>
    </Site>
  );
}
