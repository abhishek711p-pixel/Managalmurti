/** Shows an amount in paise as rupees: 119950 becomes ₹1,199.50 */
export const inr = (paise: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: paise % 100 ? 2 : 0, maximumFractionDigits: 2 }).format(paise / 100);
/** Reads rupees typed by a person ("1,199.50") into paise. NaN when it is not an amount. */
export const paise = (text: string) => { const v = text.replace(/[,\s₹]/g, ""); return /^\d{1,7}(\.\d{1,2})?$/.test(v) ? Math.round(Number(v) * 100) : NaN; };
/** The same, for optional shop settings: empty or wrong means `none`. */
export const paiseOr = (text: string, none: number) => { const n = paise(text); return Number.isNaN(n) ? none : n; };
/** Fills {name} style gaps in a sentence. */
export const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k) => String(values[k] ?? ""));
export const shortDay = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
export const percentOff = (mrp: number, price: number) => (mrp > price ? Math.floor(((mrp - price) / mrp) * 100) : 0);
export const day = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
export const lines = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);
/* Accepts 98765 43210, +91 98765 43210 and 098765 43210. Returns ten digits or null. */
export function indianMobile(text: string) {
  const d = text.replace(/\D/g, "").replace(/^(?:0|91)(?=\d{10}$)/, "");
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

/** "₹0.85 per g" from an MRP in paise and a net quantity like "500 g", "1 kg", "750 ml" or "4 pieces". */
export function unitPrice(mrp: number, quantity: string) {
  const m = quantity.trim().match(/^(\d+(?:\.\d+)?)\s*(kg|g|l|ml|pieces?|pcs|n)$/i);
  if (!m || !(Number(m[1]) > 0)) return null;
  let n = Number(m[1]), unit = m[2].toLowerCase();
  if (unit === "g" && n >= 1000) { n /= 1000; unit = "kg"; }
  if (unit === "kg" && n < 1) { n *= 1000; unit = "g"; }
  if (unit === "ml" && n >= 1000) { n /= 1000; unit = "l"; }
  if (unit === "l" && n < 1) { n *= 1000; unit = "ml"; }
  const name = unit === "l" ? "litre" : unit === "kg" || unit === "g" || unit === "ml" ? unit : "piece";
  return `₹${(mrp / 100 / n).toFixed(2)} per ${name}`;
}

/** A page of this website to go to next, or the account page. Never another website. */
export function safePath(v: string, otherwise = "/account") {
  if (!/^\/(?![/\\])[^\\\s]{0,300}$/.test(v) || /^\/(api|admin)(?:$|[/?])/.test(v)) return otherwise;
  try { const u = new URL(v, "http://site.invalid"); return u.host === "site.invalid" ? u.pathname + u.search : otherwise; } catch { return otherwise; }
}
