import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Site } from "@/components/Site";
import { getText } from "@/lib/i18n";
import { getSettings } from "@/lib/store";
import { POLICIES } from "@/lib/types";

type Props = { params: Promise<{ slug: string }> };
const find = async (p: Props["params"]) => { const { slug } = await p; return POLICIES.find((x) => x.slug === slug); };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await find(params))?.en };
}

export default async function Policy({ params }: Props) {
  const policy = await find(params);
  if (!policy) notFound();
  const { lang, t } = await getText();
  const text = (await getSettings())[policy.key];
  return (
    <Site>
      <div className="wrap page-head" style={{ paddingBottom: 88 }}>
        <h1>{lang === "hi" ? policy.hi : policy.en}</h1>
        <p className="prose measure" style={{ marginTop: 20 }}>{text || t.policySoon}</p>
      </div>
    </Site>
  );
}
