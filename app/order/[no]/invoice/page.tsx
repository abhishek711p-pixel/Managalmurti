import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InvoiceSheet } from "@/components/shop/InvoiceSheet";
import { PrintButton } from "@/components/shop/PrintButton";
import { currentCustomer } from "@/lib/customers";
import { getText } from "@/lib/i18n";
import { getOrder } from "@/lib/orders";
import { getSettings } from "@/lib/store";

export const metadata: Metadata = { title: "Invoice", robots: { index: false }, referrer: "no-referrer" };

export default async function Invoice({ params, searchParams }: { params: Promise<{ no: string }>; searchParams: Promise<{ k?: string }> }) {
  const o = await getOrder((await params).no), { k } = await searchParams, me = await currentCustomer();
  if (!o?.invoiceNo || !((typeof k === "string" && k === o.token) || (me && me.id === o.customerId))) notFound();
  const { t } = await getText();
  return <main className="sheet-page"><PrintButton label={t.s.print} /><InvoiceSheet o={o} s={await getSettings()} /></main>;
}
