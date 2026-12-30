import { requireAdmin } from "@/lib/auth";
import { COUPON, coupon } from "@/lib/bag";
import { sql } from "@/lib/db";
import { inr, shortDay } from "@/lib/format";
import { deleteCoupon, toggleCoupon } from "../../actions";
import { CouponForm } from "./CouponForm";

export default async function Coupons() {
  await requireAdmin();
  const rows = (await sql(`${COUPON} order by c.created_at desc`)).map(coupon);
  return (
    <>
      <h1>Coupons</h1>
      {rows.length === 0 ? <p className="empty">No coupons yet. Make the first one below.</p> : (
        <table><thead><tr><th>Code</th><th>Discount</th><th>Limits</th><th className="num">Used</th><th>Status</th><th></th></tr></thead>
          <tbody>{rows.map((c) => {
            const over = c.endsAt && new Date(c.endsAt).getTime() < Date.now();
            return (
              <tr key={c.code}><td><b>{c.code}</b></td><td>{c.kind === "percent" ? `${c.value}% off${c.maxOff ? `, up to ${inr(c.maxOff)}` : ""}` : `${inr(c.value)} off`}</td>
                <td>{[c.minTotal > 0 && `Orders from ${inr(c.minTotal)}`, c.endsAt && `Until ${shortDay(c.endsAt)}`, c.perPhone && `${c.perPhone} per customer`].filter(Boolean).join(", ") || "None"}</td>
                <td className="num">{c.used}{c.maxUses !== null && ` of ${c.maxUses}`}</td><td><span className={c.live && !over ? "state-on" : "state-off"}>{over ? "Expired" : c.live ? "On" : "Off"}</span></td>
                <td><div className="bar"><form action={toggleCoupon.bind(null, c.code, !c.live)}><button className="quiet" aria-label={`Turn ${c.live ? "off" : "on"} ${c.code}`}>{c.live ? "Turn off" : "Turn on"}</button></form><details className="inline"><summary className="red">Delete</summary><form action={deleteCoupon.bind(null, c.code)}><button className="quiet red">Yes, delete {c.code}</button></form></details></div></td></tr>
            );
          })}</tbody></table>
      )}
      <h2 style={{ marginTop: 48 }}>New coupon</h2>
      <CouponForm />
    </>
  );
}
