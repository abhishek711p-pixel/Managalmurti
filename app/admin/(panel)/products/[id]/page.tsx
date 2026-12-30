import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { day } from "@/lib/format";
import { getProduct, stockMoves } from "@/lib/store";
import { ProductForm } from "../ProductForm";

export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const product = await getProduct((await params).id);
  if (!product) notFound();
  const moves = await stockMoves(product.id);
  return (
    <>
      <h1>{product.name}</h1>
      <ProductForm key={product.updatedAt} product={product} />
      {moves.length > 0 && <details className="fold"><summary>Stock history</summary><table><thead><tr><th>When</th><th>What</th><th>Size</th><th className="num">Pieces</th></tr></thead><tbody>{moves.map((m, i) => <tr key={i}><td>{day(m.at)}</td><td>{m.reason}</td><td>{m.size}</td><td className="num">{m.change > 0 ? `+${m.change}` : m.change}</td></tr>)}</tbody></table></details>}
    </>
  );
}
