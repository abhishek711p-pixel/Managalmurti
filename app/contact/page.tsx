import type { Metadata } from "next";
import { EnquiryForm } from "@/components/EnquiryForm";
import { Site } from "@/components/Site";
import { getText } from "@/lib/i18n";
import { getSettings } from "@/lib/store";

export const metadata: Metadata = { title: "Contact" };

export default async function Contact() {
  const { t } = await getText();
  const s = await getSettings();
  const { name, mobile, city, message, optional, send, sending, sentTitle, sentText, consent } = t;
  const known = s.phone || s.email || s.address;
  return (
    <Site>
      <div className="wrap page-head page-gold"><h1>{t.contactTitle}</h1></div>
      <div className="wrap split">
        <div>
          <p className="measure">{known ? t.contactText : t.contactSoon}</p>
          <dl className="facts">
            {s.phone && <div><dt>{t.phone}</dt><dd><a href={`tel:${s.phone.replace(/[^\d+]/g, "")}`}>{s.phone}</a></dd></div>}
            {s.email && <div><dt>{t.email}</dt><dd><a href={`mailto:${s.email}`}>{s.email}</a></dd></div>}
            {s.address && <div><dt>{t.address}</dt><dd>{s.address}</dd></div>}
            {s.hours && <div><dt>{t.hours}</dt><dd>{s.hours}</dd></div>}
            {(s.complaintName || s.complaintPhone || s.complaintEmail) && <div><dt>{t.complaintTitle}</dt><dd>{[s.complaintName, s.complaintPhone, s.complaintEmail].filter(Boolean).join("\n")}</dd></div>}
          </dl>
        </div>
        <EnquiryForm type="contact" labels={{ name, mobile, city, message, optional, send, sending, sentTitle, sentText, consent }} />
      </div>
    </Site>
  );
}
