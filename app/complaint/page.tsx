import type { Metadata } from "next";
import { EnquiryForm } from "@/components/EnquiryForm";
import { Site } from "@/components/Site";
import { getText } from "@/lib/i18n";
import { getSettings } from "@/lib/store";

export const metadata: Metadata = { title: "Complaint" };
export default async function Complaint({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order } = await searchParams;
  const { t } = await getText();
  const s = await getSettings();
  const { name, mobile, city, message, optional, send, sending, sentTitle, sentText, consent } = t;
  const officer = [s.complaintName, s.complaintPhone, s.complaintEmail].filter(Boolean);
  return (
    <Site>
      <div className="wrap page-head page-gold"><h1>{t.s.complaint}</h1></div>
      <div className="wrap split">
        <div className="measure"><p>{t.s.complaintText}</p>{officer.length > 0 && <p style={{ marginTop: 16 }}>{officer.join(", ")}</p>}</div>
        <EnquiryForm type="complaint" order={typeof order === "string" ? order.slice(0, 20) : ""} labels={{ name, mobile, city, message: t.s.complaintWhat, optional, send, sending, sentTitle, sentText, consent, orderNo: t.s.complaintOrder, copyTitle: t.s.complaintDone, copyText: t.s.complaintKeep }} />
      </div>
    </Site>
  );
}
