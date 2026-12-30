import { revalidatePath } from "next/cache";
import { markPaid } from "@/lib/orders";
import { webhookOk } from "@/lib/razorpay";

/* Razorpay calls this after every payment, even if the customer closed the page. */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!webhookOk(raw, req.headers.get("x-razorpay-signature") ?? "")) return new Response("Bad signature", { status: 400 });
  const e = JSON.parse(raw) as { event: string; payload?: { payment?: { entity?: { id: string; order_id: string; amount: number; status: string } } } };
  const p = e.payload?.payment?.entity;
  if ((e.event === "payment.captured" || e.event === "order.paid") && p?.order_id && p.status === "captured") {
    if (await markPaid(p.order_id, p.id, p.amount)) revalidatePath("/", "layout");
    else console.error("A payment came in that matches no order", p.id, p.order_id);
  }
  return new Response("ok");
}
