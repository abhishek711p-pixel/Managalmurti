"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { endSession, passwordMatches, requireAdmin, startSession } from "@/lib/auth";
import { MAX_PHOTOS, storePhotos } from "@/lib/photos";
import { sql } from "@/lib/db";
import { indianMobile, paise as rupees } from "@/lib/format";
import { adjustWallet, closeWithdrawal, forgetTotals, setSponsor } from "@/lib/network";
import { moveOrder, refundOrder, setShopNote } from "@/lib/orders";
import { acknowledge, allow, getProduct, removePhotos, removeProduct, removeSamples, saveProduct, saveSettings, removeEnquiry, setEnquiryDone, setProductLive, setStock } from "@/lib/store";
import { EMPTY_SETTINGS, isCategory, type OrderStatus, type Settings } from "@/lib/types";

const text = (data: FormData, key: string, max: number) => {
  const v = data.get(key);
  return typeof v === "string" ? v.replace(/\r\n/g, "\n").trim().slice(0, max) : "";
};
const refresh = () => revalidatePath("/", "layout");

export async function login(_: { error?: string }, data: FormData): Promise<{ error?: string }> {
  const from = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (!(await allow(`admin:${from}`, 8, 10))) return { error: "Too many tries. Wait ten minutes, then try again." };
  if (!passwordMatches(String(data.get("password") ?? ""))) return { error: "That password is not correct." };
  await startSession();
  redirect("/admin");
}

export async function logout() {
  await endSession();
  redirect("/admin/login");
}

export type ProductState = { errors?: Record<string, string> };

export async function submitProduct(_: ProductState, data: FormData): Promise<ProductState> {
  await requireAdmin();
  const id = text(data, "id", 40);
  const old = id ? await getProduct(id) : null;
  if (id && !old) return { errors: { form: "This product was deleted. Go back to the product list." } };

  const errors: Record<string, string> = {};
  const name = text(data, "name", 120);
  const category = text(data, "category", 20);
  const mrp = rupees(text(data, "mrp", 14)), price = rupees(text(data, "price", 14));
  const sizes = data.getAll("size").map((v) => String(v).trim().slice(0, 40)), counts = data.getAll("stock").map((v) => String(v).trim());
  const variants = sizes.map((size, i) => ({ size, stock: Number(counts[i]) }));
  const gst = text(data, "gstRate", 6), hsn = text(data, "hsn", 8);

  if (name.length < 2) errors.name = "Enter the product name.";
  if (!isCategory(category)) errors.category = "Choose a category.";
  if (!(mrp > 0)) errors.mrp = "Enter the MRP in rupees, for example 799.";
  if (!(price > 0)) errors.price = "Enter the selling price in rupees, for example 649.";
  else if (mrp > 0 && price > mrp) errors.price = "The selling price cannot be higher than the MRP.";
  if (!variants.length || counts.some((c) => !/^\d{1,6}$/.test(c))) errors.stock = "Enter how many pieces you have. Use 0 if there are none.";
  else if (variants.length > 1 && sizes.some((x) => !x)) errors.stock = "Give every size a name, or remove the empty row.";
  else if (new Set(sizes.map((x) => x.toLowerCase())).size !== sizes.length) errors.stock = "Two rows have the same size.";
  if (gst && !(Number(gst) >= 0 && Number(gst) <= 40)) errors.gstRate = "Enter the GST percent, for example 5 or 18.";
  if (hsn && !/^\d{4,8}$/.test(hsn)) errors.hsn = "An HSN code has 4 to 8 digits.";

  const food = data.get("food") === "veg" ? "veg" : data.get("food") === "nonveg" ? "nonveg" : "", netQuantity = text(data, "netQuantity", 40);
  if (category === "grocery" && data.get("live") === "yes") {
    if (!food) errors.food = "Choose the mark that is on the pack.";
    if (!netQuantity) errors.netQuantity = "Enter the quantity on the pack, for example 500 g.";
  }

  const drop = new Set(data.getAll("dropPhoto").map(String));
  const kept = (old?.photos ?? []).filter((p) => !drop.has(p));
  const files = data.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
  if (kept.length + files.length > MAX_PHOTOS) errors.photos = `A product can have ${MAX_PHOTOS} photos. Remove some first.`;
  if (Object.keys(errors).length || !isCategory(category)) return { errors };

  const stored = await storePhotos(files);
  if ("error" in stored) return { errors: { photos: stored.error } };

  const cover = text(data, "cover", 60);
  const photos = [...kept, ...stored.saved].sort((a, b) => Number(b === cover) - Number(a === cover));
  const saved = await saveProduct({
    name, category, mrp, price, photos,
    nameHi: text(data, "nameHi", 120),
    description: text(data, "description", 3000),
    variants, hsn, gstRate: gst ? Number(gst) : null,
    importer: text(data, "importer", 300),
    bestBefore: text(data, "bestBefore", 60),
    netQuantity, food,
    ingredients: text(data, "ingredients", 2000),
    madeBy: text(data, "madeBy", 300),
    origin: text(data, "origin", 60),
    live: data.get("live") === "yes",
  }, old?.id);
  if (!saved) { await removePhotos(stored.saved); return { errors: { form: "This product was deleted. Go back to the product list." } }; }
  if (old) await removePhotos(old.photos.filter((p) => drop.has(p)));
  refresh();
  redirect("/admin/products?saved=1");
}

export async function toggleLive(id: string, live: boolean) {
  await requireAdmin();
  await setProductLive(id, live);
  refresh();
}

export async function deleteProduct(id: string) {
  await requireAdmin();
  await removeProduct(id);
  refresh();
  redirect("/admin/products?deleted=1");
}

export async function deleteSamples() {
  await requireAdmin();
  await removeSamples();
  refresh();
  redirect("/admin/products?deleted=1");
}

export async function markEnquiry(id: string, done: boolean, data?: FormData) {
  await requireAdmin();
  await setEnquiryDone(id, done, data ? text(data, "reply", 2000) || undefined : undefined);
  refresh();
}
export async function deleteEnquiry(id: string) {
  await requireAdmin();
  await removeEnquiry(id);
  refresh();
}
export async function acknowledgeComplaint(id: string) {
  await requireAdmin();
  await acknowledge(id);
  refresh();
}

/* ---------- orders ---------- */
const STEPS: OrderStatus[] = ["confirmed", "packed", "shipped", "delivered", "returned", "cancelled"];
export async function stepOrder(no: string, to: OrderStatus, data: FormData) {
  await requireAdmin();
  if (!STEPS.includes(to)) return;
  const url = text(data, "trackingUrl", 300), note = text(data, "note", 300);
  const done = await moveOrder(no, to, {
    by: "shop", note, reason: to === "cancelled" ? note : undefined, restock: data.get("restock") === "yes",
    courier: text(data, "courier", 60), trackingNo: text(data, "trackingNo", 60), trackingUrl: /^https?:\/\//i.test(url) ? url : "",
  });
  refresh();
  redirect(`/admin/orders/${encodeURIComponent(no)}${done ? "" : "?late=1"}`);
}
export async function saveShopNote(no: string, data: FormData) {
  await requireAdmin();
  await setShopNote(no, text(data, "note", 2000));
  refresh();
}
export async function refund(_: { error?: string }, data: FormData): Promise<{ error?: string }> {
  await requireAdmin();
  const hand = data.get("hand") === "yes", ref = text(data, "ref", 100);
  if (hand && !ref) return { error: "Enter the reference of the refund." };
  const error = await refundOrder(text(data, "no", 20), hand ? ref : null);
  refresh();
  return error ? { error } : {};
}
export async function countStock(id: string, size: string, stock: number) {
  await requireAdmin();
  if (Number.isInteger(stock) && stock >= 0 && stock < 1_000_000) await setStock(id, size, stock);
  refresh();
}

/* ---------- coupons ---------- */
export type CouponState = { errors?: Record<string, string>; saved?: number };
export async function submitCoupon(_: CouponState, data: FormData): Promise<CouponState> {
  await requireAdmin();
  const errors: Record<string, string> = {};
  const code = text(data, "code", 30).toUpperCase().replace(/\s/g, ""), kind = data.get("kind") === "flat" ? "flat" : "percent";
  const typed = text(data, "value", 14), value = kind === "flat" ? rupees(typed) : /^\d{1,2}$/.test(typed) ? Number(typed) : NaN;
  const money = (k: string) => { const v = text(data, k, 14); if (!v) return null; const n = rupees(v); if (!(n > 0)) errors[k] = "Enter an amount in rupees."; return n; };
  const whole = (k: string) => { const v = text(data, k, 7); if (!v) return null; if (!/^[1-9]\d*$/.test(v)) errors[k] = "Enter a whole number."; return Number(v); };
  const minTotal = money("minTotal"), maxOff = money("maxOff"), maxUses = whole("maxUses"), perPhone = whole("perPhone"), last = text(data, "endsAt", 10);
  if (!/^[A-Z0-9]{3,20}$/.test(code)) errors.code = "Use 3 to 20 letters and numbers.";
  if (!(value > 0)) errors.value = kind === "flat" ? "Enter an amount in rupees." : "Enter a percent from 1 to 99.";
  if (last && (!/^\d{4}-\d{2}-\d{2}$/.test(last) || new Date(`${last}T23:59:59+05:30`).getTime() < Date.now())) errors.endsAt = "Choose today or a later day.";
  if (Object.keys(errors).length) return { errors };
  const made = await sql("insert into coupons (code, kind, value, min_total, max_off, ends_at, max_uses, per_phone) values ($1,$2,$3,$4,$5,$6,$7,$8) on conflict do nothing returning code",
    [code, kind, value, minTotal ?? 0, kind === "percent" ? maxOff : null, last ? `${last}T23:59:59+05:30` : null, maxUses, perPhone]);
  if (!made.length) return { errors: { code: "This code already exists." } };
  refresh();
  return { saved: Date.now() };
}
export async function toggleCoupon(code: string, live: boolean) {
  await requireAdmin();
  await sql("update coupons set live = $2 where code = $1", [code, live]);
  refresh();
}
export async function deleteCoupon(code: string) {
  await requireAdmin();
  await sql("delete from coupons where code = $1", [code]);
  refresh();
}

const MONEY = ["deliveryCharge", "freeAbove", "codFee", "codLimit", "minWithdraw"] as const;
const PERCENTS = { sponsorPct: 90, passPct: 50, memberOff: 90, spendShare: 100 } as const;
export type SettingsState = { saved?: number; errors?: Record<string, string> };
export async function submitSettings(_: SettingsState, data: FormData): Promise<SettingsState> {
  await requireAdmin();
  const next = Object.fromEntries(
    Object.keys(EMPTY_SETTINGS).map((k) => [k, text(data, k, k.startsWith("policy") ? 20000 : 2000)]),
  ) as Settings;
  const errors: Record<string, string> = {};
  for (const k of MONEY) if (next[k] && Number.isNaN(rupees(next[k]))) errors[k] = "Enter an amount in rupees, for example 49.";
  if (next.returnDays && !/^\d{1,3}$/.test(next.returnDays)) errors.returnDays = "Enter a number of days, for example 7.";
  if (next.pins && next.pins.split(/[\s,]+/).filter(Boolean).some((p) => !/^\d{1,6}$/.test(p))) errors.pins = "Use only PIN codes or their first digits, separated by commas.";
  if (next.gst && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test((next.gst = next.gst.toUpperCase().replace(/\s/g, "")))) errors.gst = "A GSTIN has 15 letters and numbers. Check it again.";
  if (next.gstScheme !== "composition") next.gstScheme = "regular";
  if (next.gstScheme === "composition" && !next.state) errors.state = "Composition dealers can sell only inside their own state. Choose it.";
  for (const [k, max] of Object.entries(PERCENTS) as [keyof typeof PERCENTS, number][]) {
    const n = Number(next[k]);
    if (next[k] === "" || !Number.isFinite(n) || n < 0 || n > max) errors[k] = `Enter a percentage from 0 to ${max}.`;
  }
  if (next.fssai && !/^\d{14}$/.test((next.fssai = next.fssai.replace(/\s/g, "")))) errors.fssai = "An FSSAI number has 14 digits.";
  if (next.whatsapp && !indianMobile(next.whatsapp)) errors.whatsapp = "Enter a 10 digit mobile number.";
  if (Object.keys(errors).length) return { errors };
  await saveSettings(next);
  refresh();
  return { saved: Date.now() };
}

/* ---------- network ---------- */

export async function payWithdrawal(id: number, data: FormData) {
  await requireAdmin();
  const ref = text(data, "ref", 120);
  if (!ref) return;
  await closeWithdrawal(id, true, ref);
  await forgetTotals();
  refresh();
}
export async function rejectWithdrawal(id: number, data: FormData) {
  await requireAdmin();
  await closeWithdrawal(id, false, text(data, "note", 200));
  await forgetTotals();
  refresh();
}
export async function changeSponsor(customerId: string, data: FormData) {
  await requireAdmin();
  const problem = await setSponsor(customerId, text(data, "code", 30), true);
  refresh();
  if (problem) redirect(`/admin/customers/${customerId}?sponsor=${problem}#network`);
}
export async function adjustMember(customerId: string, data: FormData) {
  await requireAdmin();
  const amount = rupees(text(data, "amount", 12)), note = text(data, "note", 200), wallet = data.get("wallet") === "spend" ? "spend" : "cash";
  if (Number.isNaN(amount) || amount <= 0 || !note) redirect(`/admin/customers/${customerId}?adjust=bad#network`);
  await adjustWallet(customerId, wallet, data.get("way") === "minus" ? -amount : amount, note);
  await forgetTotals();
  refresh();
}
