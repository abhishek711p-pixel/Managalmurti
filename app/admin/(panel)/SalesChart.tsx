"use client";
import { useState } from "react";
import { inr } from "@/lib/format";

type Day = { day: string; total: number; orders: number };
const name = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const orders = (n: number) => (n === 1 ? "1 order" : `${n} orders`);

export function SalesChart({ days }: { days: Day[] }) {
  const [on, setOn] = useState<number | null>(null);
  const W = 900, H = 220, foot = 28, left = 74, step = (W - left) / days.length, bar = Math.min(18, step - 4);
  const most = Math.max(...days.map((d) => d.total));
  if (!most) return <p className="soft">No orders in the last 30 days. Sales will show here day by day.</p>;
  const unit = 10 ** Math.floor(Math.log10(most)), top = [1, 2, 2.5, 5, 10].map((n) => n * unit).find((n) => n >= most)!;
  const y = (v: number) => H - foot - (v / top) * (H - foot - 14);
  const at = on === null ? null : days[on];
  return (
    <figure className="chart" onPointerLeave={() => setOn(null)}>
      <figcaption>{at ? <><b>{name(at.day)}</b> {inr(at.total)}, {orders(at.orders)}</> : <><b>Last 30 days</b> {inr(days.reduce((n, d) => n + d.total, 0))}, {orders(days.reduce((n, d) => n + d.orders, 0))}</>}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Sales per day for the last 30 days. The table below has the same numbers.">
        {[0, 0.5, 1].map((f) => <g key={f}><line x1={left} x2={W} y1={y(top * f)} y2={y(top * f)} className="grid" /><text x={left - 10} y={y(top * f) + 5} textAnchor="end">{inr(top * f)}</text></g>)}
        {days.map((d, i) => {
          const x = left + i * step + (step - bar) / 2, h = H - foot - y(d.total), r = Math.min(4, h);
          return (
            <g key={d.day} onPointerEnter={() => setOn(i)} onPointerDown={() => setOn(i)}>
              <rect x={left + i * step} y={0} width={step} height={H - foot} fill="transparent" />
              {h > 0 && <path className={on === i ? "bar is-on" : "bar"} d={`M${x} ${H - foot}V${y(d.total) + r}q0-${r} ${r}-${r}h${bar - 2 * r}q${r} 0 ${r} ${r}V${H - foot}z`} />}
              {(days.length - 1 - i) % 7 === 0 && <text x={left + (i + 0.5) * step} y={H - 7} textAnchor={i === days.length - 1 ? "end" : "middle"}>{name(d.day)}</text>}
            </g>
          );
        })}
      </svg>
      <details><summary>Show as a table</summary><table><thead><tr><th>Day</th><th className="num">Orders</th><th className="num">Sales</th></tr></thead><tbody>{days.filter((d) => d.orders).reverse().map((d) => <tr key={d.day}><td>{name(d.day)}</td><td className="num">{d.orders}</td><td className="num">{inr(d.total)}</td></tr>)}</tbody></table></details>
    </figure>
  );
}
