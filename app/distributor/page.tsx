import type { Metadata } from "next";
import { EnquiryForm } from "@/components/EnquiryForm";
import { Site } from "@/components/Site";
import { getText } from "@/lib/i18n";

export const metadata: Metadata = { title: "Distributors" };

export default async function Distributor() {
  const { t } = await getText();
  const { name, mobile, city, message, optional, send, sending, sentTitle, sentText, consent } = t;
  return (
    <Site>
      <div className="wrap page-head page-gold"><h1>{t.joinTitle}</h1></div>
      <div className="wrap split">
        <div className="measure"><p>{t.joinText}</p><p style={{ marginTop: 16, fontWeight: 600 }}>{t.joinNote}</p></div>
        <EnquiryForm type="distributor" askCity labels={{ name, mobile, city, message, optional, send, sending, sentTitle, sentText, consent }} />
      </div>
    </Site>
  );
}
