import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { listProducts } from "@/lib/store";
import { StockCell } from "./StockCell";

export default async function Stock({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const q = String((await searchParams).q ?? "").trim().slice(0, 60).toLowerCase();
  const rows = (await listProducts()).filter((p) => !q || `${p.name} ${p.nameHi}`.toLowerCase().includes(q)).flatMap((p) => p.variants.map((v) => ({ p, v }))).sort((a, b) => a.v.stock - b.v.stock || a.p.name.localeCompare(b.p.name));
  return (
    <>
      <div className="row-head"><h1>Stock</h1><form action="/admin/stock" className="search"><input type="search" name="q" defaultValue={q} aria-label="Search products" placeholder="Product name" /><button className="btn">Search</button></form></div>
      <p className="soft" style={{ marginTop: 8 }}>Lowest first. Orders reduce these numbers by themselves. Change one when you count or receive stock.</p>
      {rows.length === 0 ? <p className="empty">No product matches that.</p> : (
        <table><thead><tr><th>Product</th><th>Size</th><th>Pieces</th></tr></thead>
          <tbody>{rows.map(({ p, v }) => <tr key={`${p.id} ${v.size}`}><td><Link className="link" href={`/admin/products/${p.id}`}>{p.name}</Link>{!p.live && <small>Hidden</small>}</td><td>{v.size}</td><td><StockCell key={v.stock} id={p.id} size={v.size} stock={v.stock} name={`${p.name} ${v.size}`} /></td></tr>)}</tbody>
        </table>
      )}
    </>
  );
}
