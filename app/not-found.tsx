import Link from "next/link";
import { Site } from "@/components/Site";
import { getText } from "@/lib/i18n";

export default async function NotFound() {
  const { t } = await getText();
  return (
    <Site>
      <div className="wrap page-head" style={{ paddingBottom: 96 }}>
        <h1>{t.missing}</h1><p style={{ margin: "16px 0 24px" }}>{t.missingText}</p><Link className="btn" href="/shop">{t.back}</Link>
      </div>
    </Site>
  );
}
