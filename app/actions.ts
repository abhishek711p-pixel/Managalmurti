"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { indianMobile } from "@/lib/format";
import { getText, type Lang } from "@/lib/i18n";
import { visitor } from "@/lib/customers";
import { addEnquiry, allow, getLiveProductBySlug } from "@/lib/store";
import type { EnquiryType } from "@/lib/types";

export async function setLang(lang: Lang) {
  (await cookies()).set("lang", lang === "hi" ? "hi" : "en", { path: "/", maxAge: 31536000, sameSite: "lax" });
  revalidatePath("/", "layout");
}

export type EnquiryState = { sent?: boolean; copy?: { no: string; text: string; at: string }; errors?: Partial<Record<"name" | "phone" | "city" | "message" | "form", string>> };

const clean = (v: FormDataEntryValue | null, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function sendEnquiry(_: EnquiryState, data: FormData): Promise<EnquiryState> {
  const { t } = await getText();
  if (clean(data.get("website"), 10)) return { sent: true };

  const asked = clean(data.get("type"), 20);
  const type: EnquiryType = asked === "distributor" || asked === "product" || asked === "complaint" ? asked : "contact";
  const name = clean(data.get("name"), 80);
  const phone = indianMobile(clean(data.get("phone"), 20));
  const city = clean(data.get("city"), 80);
  const errors: EnquiryState["errors"] = {};
  if (name.length < 2) errors.name = t.errName;
  if (!phone) errors.phone = t.errPhone;
  if (type === "distributor" && city.length < 2) errors.city = t.errCity;
  const message = clean(data.get("message"), type === "complaint" ? 3000 : 1000);
  if (type === "complaint" && message.length < 8) errors.message = t.s.eComplaint;
  if (!phone || Object.keys(errors).length) return { errors };
  if (!(await allow(`enquiry:${await visitor()}`, 12, 60))) return { errors: { form: t.s.tooMany } };

  try {
    const product = type === "product" ? await getLiveProductBySlug(clean(data.get("product"), 80)) : null;
    const saved = await addEnquiry({ type, name, phone, city, message, product: product?.name ?? "", orderNo: clean(data.get("orderNo"), 20).toUpperCase() });
    revalidatePath("/admin", "layout");
    if (type === "complaint") return { sent: true, copy: { no: saved.no, text: saved.message, at: saved.createdAt } };
  } catch (err) {
    console.error("Enquiry could not be saved", err);
    return { errors: { form: t.errSave } };
  }
  revalidatePath("/admin", "layout");
  return { sent: true };
}
