import { fill, inr } from "./format";
import type { ShopText } from "./i18n-shop";
import type { Order } from "./types";

export function payLine(o: Pick<Order, "payStatus" | "payMethod" | "total">, t: ShopText) {
  const key = o.payStatus === "pending" || o.payStatus === "paid" ? `pay_${o.payMethod}_${o.payStatus}` : `pay_${o.payStatus}`;
  return fill(t[key as keyof ShopText], { amount: inr(o.total) });
}

/*
  GST that is already inside each price. Coupon money is shared across items by value;
  delivery and the cash charge are taxed at the highest rate in the order.
  Returns null when the shop has no GSTIN or an item has no rate: then it is a plain receipt.
*/
export function taxLines(o: Order, gstin: string, scheme = "regular") {
  if (!gstin || scheme === "composition" || !o.items.length || o.items.some((i) => i.gstRate === null)) return null;
  const off = o.discount + o.memberOff;
  let left = off;
  const parts = o.items.map((i, n) => {
    const gross = i.price * i.qty;
    const cut = n === o.items.length - 1 ? left : Math.round((off * gross) / o.subtotal);
    left -= cut;
    return { name: i.name, size: i.size, hsn: i.hsn, qty: i.qty, price: i.price, cut, amount: gross - cut, rate: i.gstRate! };
  });
  const top = Math.max(...parts.map((p) => p.rate)), extra = o.delivery + o.codFee;
  if (extra) parts.push({ name: o.codFee ? "Delivery and cash on delivery charge" : "Delivery", size: "", hsn: "", qty: 1, price: extra, cut: 0, amount: extra, rate: top });
  return parts.map((p) => { const taxable = Math.round((p.amount * 100) / (100 + p.rate)); return { ...p, taxable, tax: p.amount - taxable }; });
}
