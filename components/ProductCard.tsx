import Link from "next/link";
import { ViewTransition } from "react";
import { SaveButton } from "@/components/shop/SaveButton";
import { savedIds } from "@/lib/customers";
import { fill, inr, percentOff } from "@/lib/format";
import { getText } from "@/lib/i18n";
import { CATEGORIES, type Product } from "@/lib/types";

export async function Price({ p }: { p: Product }) {
  const { t } = await getText();
  const off = percentOff(p.mrp, p.price);
  return (
    <p className="price">
      <b>{inr(p.price)}</b>
      {p.mrp > p.price && <span><s aria-label={`${t.mrp} ${inr(p.mrp)}`}>{t.mrp} {inr(p.mrp)}</s></span>}
      {off > 0 && <em>{t.off(off)}</em>}
    </p>
  );
}

export async function ProductCard({ p }: { p: Product }) {
  const { t, pick } = await getText();
  const name = pick(p.name, p.nameHi);
  const color = CATEGORIES.find((c) => c.id === p.category)?.color;
  const on = (await savedIds()).has(p.id);
  return (
    <div className="good-box">
    <Link className="good" href={`/product/${p.slug}`}>
      <ViewTransition name={`photo-${p.id}`} share="morph" default="none">
        <div className="pic" style={{ background: color }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {p.photos[0] ? <img src={`/media/${p.photos[0]}`} alt="" loading="lazy" decoding="async" draggable={false} /> : <span>{name}</span>}
        </div>
      </ViewTransition>
      <h3>{name}</h3>
      <Price p={p} />
      {p.stock === 0 && <p className="stock-out">{t.out}</p>}
    </Link>
    <SaveButton id={p.id} on={on} save={fill(t.s.saveName, { name })} unsave={fill(t.s.unsaveName, { name })} />
    </div>
  );
}
