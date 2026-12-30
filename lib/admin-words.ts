import type { OrderStatus, PayStatus } from "./types";

export const STATUS: Record<OrderStatus, string> = { pending_payment: "Payment pending", placed: "New", confirmed: "Confirmed", packed: "Packed", shipped: "Shipped", delivered: "Delivered", return_requested: "Return asked", returned: "Returned", cancelled: "Cancelled" };
export const PAY: Record<PayStatus, string> = { pending: "Not paid yet", paid: "Paid", refund_due: "Refund due", refunding: "Refund started", refunded: "Refunded", none: "Nothing to collect" };
/** The one thing to do next. */
export const STEP: Partial<Record<OrderStatus, { to: OrderStatus; label: string; say: string }>> = {
  placed: { to: "confirmed", label: "Confirm order", say: "Check the address and call the customer if anything is unclear." },
  confirmed: { to: "packed", label: "Mark as packed", say: "Print the packing slip, pack the items, then mark it. This also makes the invoice number." },
  packed: { to: "shipped", label: "Mark as shipped", say: "Hand it to the courier and add the tracking details." },
  shipped: { to: "delivered", label: "Mark as delivered", say: "Mark it once the courier confirms delivery. Cash orders become paid." },
};
