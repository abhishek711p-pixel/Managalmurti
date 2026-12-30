import Link from "next/link";
import type { BagLine } from "@/lib/bag";
import { fill, inr } from "@/lib/format";
import { getText } from "@/lib/i18n";
import { MAX_QTY } from "@/lib/types";
import { LineQty } from "./BagParts";

/* eslint-disable @next/next/no-img-element */
export async function BagRows({ lines, edit = false }: { lines: BagLine[]; edit?: boolean }) {
  const { t, pick } = await getText();
  return (
    <ul className={edit ? "bag-rows" : "bag-rows small"}>
      {lines.map((l) => {
        const name = pick(l.name, l.nameHi);
        return (
          <li key={`${l.productId} ${l.size}`} className={l.stock ? undefined : "is-out"}>
            <Link href={`/product/${l.slug}`} tabIndex={-1} aria-hidden>{l.photo ? <img src={`/media/${l.photo}`} alt="" loading="lazy" decoding="async" /> : <i />}</Link>
            <div>
              <h3><Link href={`/product/${l.slug}`}>{name}</Link></h3>
              <p className="soft">{[l.size && fill(t.s.size, { size: l.size }), !edit && fill(t.s.qty, { n: l.qty })].filter(Boolean).join(", ")}</p>
              {!l.ok && <p className="err">{l.stock ? fill(t.s.lessStock, { n: l.stock }) : t.s.soldOut}</p>}
              {edit && <LineQty id={l.productId} size={l.size} qty={l.qty} max={Math.min(MAX_QTY, l.stock)} t={{ less: t.s.less, more: t.s.more, remove: t.s.remove, quantity: t.s.quantity }} />}
            </div>
            <p className="line-price"><b>{inr(l.price * l.qty)}</b>{l.mrp > l.price && <s>{inr(l.mrp * l.qty)}</s>}</p>
          </li>
        );
      })}
    </ul>
  );
}
