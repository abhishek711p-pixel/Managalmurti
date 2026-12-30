import type { Metadata } from "next";
import Link from "next/link";
import { ProductCard } from "@/components/ProductCard";
import { Site } from "@/components/Site";
import { getText } from "@/lib/i18n";
import { listProducts } from "@/lib/store";
import { CATEGORIES, isCategory } from "@/lib/types";

export const metadata: Metadata = { title: "Shop" };
type Query = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim().slice(0, 80) ?? "";

export default async function Shop({ searchParams }: { searchParams: Promise<Query> }) {
  const sp = await searchParams;
  const { lang, t } = await getText();
  const q = one(sp.q), size = one(sp.size), sort = one(sp.sort);
  const cat = isCategory(one(sp.category)) ? one(sp.category) : "";

  const all = await listProducts({ onlyLive: true });
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const inCat = all.filter((p) => !cat || p.category === cat);
  const sizes = [...new Set(inCat.flatMap((p) => p.sizes))];
  const found = inCat.filter((p) => {
    const c = CATEGORIES.find((x) => x.id === p.category)!;
    const text = `${p.name} ${p.nameHi} ${p.description} ${c.en} ${c.hi}`.toLowerCase();
    return (!size || p.sizes.includes(size)) && words.every((w) => text.includes(w));
  });
  if (sort === "low") found.sort((a, b) => a.price - b.price);
  if (sort === "high") found.sort((a, b) => b.price - a.price);

  const link = (category: string) => {
    const u = new URLSearchParams();
    if (category) u.set("category", category);
    if (q) u.set("q", q);
    return `/shop${u.size ? `?${u}` : ""}`;
  };
  const current = CATEGORIES.find((c) => c.id === cat);

  return (
    <Site query={q}>
      <div className="band" style={{ "--c": current?.color ?? "var(--gold)", "--on": current ? "#fff" : "var(--navy-deep)" } as React.CSSProperties}>
       <div className="wrap">
        <h1 className={current ? "band-long" : undefined}>{current ? (lang === "hi" ? current.hi : current.en) : t.allProducts}</h1>
        <nav className="tabs" aria-label={t.shelves}>
          <Link href={link("")} aria-current={cat ? undefined : "page"}>{t.allProducts}</Link>
          {CATEGORIES.map((c) => <Link key={c.id} href={link(c.id)} aria-current={cat === c.id ? "page" : undefined}>{lang === "hi" ? c.hi : c.en}</Link>)}
        </nav>
       </div>
      </div>
      <div className="wrap">
        {all.length > 0 && (
          <div className="tools">
            <p className="soft" role="status">{t.results(found.length)}</p>
            <form action="/shop">
              {cat && <input type="hidden" name="category" value={cat} />}
              {q && <input type="hidden" name="q" value={q} />}
              {sizes.length > 0 && (
                <label className="field"><span>{t.size}</span>
                  <select name="size" defaultValue={size}><option value="">{t.anySize}</option>{sizes.map((s) => <option key={s}>{s}</option>)}</select>
                </label>
              )}
              <label className="field"><span>{t.sort}</span>
                <select name="sort" defaultValue={sort}><option value="">{t.newest}</option><option value="low">{t.low}</option><option value="high">{t.high}</option></select>
              </label>
              <button className="btn btn-line">{t.apply}</button>
            </form>
          </div>
        )}
      </div>
      <div className="wrap" style={{ paddingBlock: "28px 88px" }}>
        {found.length ? (
          <div className="goods">{found.map((p) => <ProductCard key={p.id} p={p} />)}</div>
        ) : (
          <div className="bare">
            <h2>{all.length ? t.noneTitle : t.emptyTitle}</h2>
            <p className="measure">{all.length ? t.noneText : t.emptyText}</p>
            <Link className="btn" href={all.length ? "/shop" : "/contact"}>{all.length ? t.seeAll : t.emptyBtn}</Link>
          </div>
        )}
      </div>
    </Site>
  );
}
