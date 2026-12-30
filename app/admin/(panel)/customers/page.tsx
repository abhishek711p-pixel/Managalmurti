import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { inr, shortDay } from "@/lib/format";
import { listCustomers } from "@/lib/orders";

const date = (d: string | null) => (d ? shortDay(new Date(d).toISOString()) : "");

export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const q = String((await searchParams).q ?? "").trim().slice(0, 60), rows = await listCustomers(q);
  return (
    <>
      <div className="row-head"><h1>Customers</h1><form action="/admin/customers" className="search"><input type="search" name="q" defaultValue={q} aria-label="Search customers" placeholder="Name, phone, email or code" /><button className="btn">Search</button></form></div>
      {rows.length === 0 ? <p className="empty">{q ? "No customer matches that." : "Everyone who logs in will be listed here."}</p> : (
        <table><thead><tr><th>Name</th><th>Contact</th><th>Logs in with</th><th>Joined</th><th className="num">Orders</th><th className="num">Spent</th><th>Last order</th></tr></thead>
          <tbody>{rows.map((c) => (
            <tr key={c.key}>
              <td><Link className="link" href={`/admin/customers/${c.key}`}>{c.name || "No name yet"}</Link>{c.code && <small>{c.code}</small>}</td>
              <td>{c.phone}{c.email && <small>{c.email}</small>}</td>
              <td>{!c.account ? "No account" : c.google && c.phone ? "Google, mobile" : c.google ? "Google" : "Mobile"}</td>
              <td>{date(c.joined)}</td><td className="num">{c.orders}</td><td className="num">{inr(c.spent)}</td><td>{date(c.last)}</td>
            </tr>
          ))}</tbody></table>
      )}
    </>
  );
}
