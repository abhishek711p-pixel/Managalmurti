import Link from "next/link";
import { PickFilter } from "../PickFilter";
import { requireAdmin } from "@/lib/auth";
import { inr } from "@/lib/format";
import { listProducts } from "@/lib/store";
import { CATEGORIES, isCategory } from "@/lib/types";
import { deleteSamples, toggleLive } from "../../actions";

export default async function Products({ searchParams }: { searchParams: Promise<{ saved?: string; deleted?: string; category?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const products = await listProducts();
  const only = isCategory(String(sp.category ?? "")) ? String(sp.category) : "";
  const shelves = CATEGORIES.map((c) => ({ ...c, items: products.filter((p) => p.category === c.id) }));
  return (
    <>
      {sp.saved && <p className="note" role="status">Product saved.</p>}
      {sp.deleted && <p className="note" role="status">Product deleted.</p>}
      <div className="row-head"><h1>Products</h1><Link className="btn" href="/admin/products/new">Add product</Link></div>
      {products.some((p) => p.sample) && (
        <div className="samples">
          <p><b>{products.filter((p) => p.sample).length} of these are samples.</b> Their names, prices, stock and photos are made up. Open one and save it with your own details to make it real, or delete them all.</p>
          <details><summary>Delete all samples</summary><form action={deleteSamples}><p>This removes only the samples. Your own products stay.</p><button className="btn">Yes, delete the samples</button></form></details>
        </div>
      )}
      {products.length === 0 ? <p className="empty">No products yet. Add the first one and it will appear in the shop.</p> : (
        <>
          <PickFilter action="/admin/products" name="category" label="Show category" value={only} options={[["", `All categories (${products.length})`], ...shelves.map((c): [string, string] => [c.id, `${c.en} (${c.items.length})`])]} />
          {only && shelves.every((c) => c.id !== only || !c.items.length) ? <p className="empty">No products in this category yet. <Link className="link" href="/admin/products/new">Add one</Link></p> : (
            <table className="by-shelf">
              <thead><tr><th>Product</th><th className="num">MRP</th><th className="num">Price</th><th className="num">Stock</th><th>Website</th><th><span className="unseen">Actions</span></th></tr></thead>
              {shelves.filter((c) => c.items.length && (!only || c.id === only)).map((c) => (
                <tbody key={c.id}>
                  <tr className="shelf"><th colSpan={6} scope="rowgroup"><i style={{ background: c.color }} />{c.en} <span>{c.items.length}</span></th></tr>
                  {c.items.map((p) => (
                    <tr key={p.id} className="product-row">
                      <td><div className="item">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {p.photos[0] ? <img src={`/media/${p.photos[0]}`} alt="" loading="lazy" decoding="async" /> : <i />}
                        <Link className="link" href={`/admin/products/${p.id}`}>{p.name}</Link>{p.sample && <small className="tag">Sample</small>}
                      </div></td>
                      <td className="num">{inr(p.mrp)}</td>
                      <td className="num">{inr(p.price)}</td>
                      <td className="num">{p.stock === 0 ? <span className="stock-out">Out of stock</span> : p.stock.toLocaleString("en-IN")}</td>
                      <td><span className={p.live ? "state-on" : "state-off"}>{p.live ? "Showing" : "Hidden"}</span></td>
                      <td><div className="acts">
                        <form action={toggleLive.bind(null, p.id, !p.live)}><button className="quiet" aria-label={`${p.live ? "Hide" : "Show"} ${p.name}`}>{p.live ? "Hide" : "Show"}</button></form>
                        <Link className="btn btn-line btn-small" href={`/admin/products/${p.id}`} aria-label={`Edit ${p.name}`}>Edit</Link>
                      </div></td>
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          )}
        </>
      )}
    </>
  );
}
