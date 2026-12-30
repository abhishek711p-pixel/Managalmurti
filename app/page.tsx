import Link from "next/link";
import { Opening } from "@/components/home/Opening";
import { Rail } from "@/components/home/Rail";
import { Lift, Reading } from "@/components/home/ScrollBits";
import { Showcase } from "@/components/home/Showcase";
import { ProductCard } from "@/components/ProductCard";
import { Site } from "@/components/Site";
import { fill, inr, lines } from "@/lib/format";
import { getText } from "@/lib/i18n";
import { getSettings, listProducts } from "@/lib/store";
import { CATEGORIES, type Category, type CategoryId } from "@/lib/types";

/* Same order as the effects in components/three/show.ts: cloth, bubbles, petals, sound waves. */
const SCENES: CategoryId[] = ["fashion", "home-care", "gifts", "electronics"];

export default async function Home() {
  const { lang, t, pick } = await getText();
  const [products, s] = await Promise.all([listProducts({ onlyLive: true }), getSettings()]);
  const promises = lines(pick(s.promisesEn, s.promisesHi));
  const brand = lang === "hi" ? "मंगलमूर्ति" : "Mangalmurti";
  const full = (c: Category) => (lang === "hi" ? c.hi : c.en);
  // the big scroll scene shows the categories that have a 3D object; the wall below it shows all of them
  const worlds = SCENES.map((id) => CATEGORIES.find((c) => c.id === id)!).map((c) => {
    const name = lang === "hi" ? c.shortHi : c.short;
    return {
      id: c.id, name, color: c.color, model: c.model!, still: c.still!, line: pick(c.lineEn, c.lineHi), see: t.seeCat(full(c)),
      goods: products.filter((p) => p.category === c.id).slice(0, 3).map((p) => ({ slug: p.slug, name: pick(p.name, p.nameHi), price: inr(p.price), photo: p.photos[0] })),
    };
  });

  // one photo from each category, fanned out like cards in the distributor section
  const hand = CATEGORIES.filter((c) => c.model).flatMap((c) => products.filter((p) => p.category === c.id && p.photos[0]).slice(-1));

  return (
    <Site overlay>
      <Opening name={brand} />
      <Showcase lang={lang} brand={brand} title={t.heroTitle} text={t.heroText} button={t.heroBtn} drag={t.drag} label={t.shelves} worlds={worlds} />

      <section className="wall-box">
        <div className="wrap"><h2>{t.s.allCats}</h2></div>
        <ul className="wall">
          {CATEGORIES.map((c) => {
            const here = products.filter((p) => p.category === c.id), photo = here.find((p) => p.photos.length && !p.model)?.photos[0] ?? here.find((p) => p.photos.length)?.photos[0];
            return (
              <li key={c.id}><Link href={`/shop?category=${c.id}`} style={{ "--c": c.color } as React.CSSProperties}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {photo && <img src={`/media/${photo}`} alt="" loading="lazy" decoding="async" />}
                <span><b>{full(c)}</b>{here.length === 0 ? t.s.soon : here.length === 1 ? t.s.oneItem : fill(t.s.nItems, { n: here.length })}</span>
              </Link></li>
            );
          })}
        </ul>
      </section>

      <section className="fresh">
        <div className="wrap row-head">
          <h2>{products.length ? t.fresh : t.emptyTitle}</h2>
          {products.length > 0 && <Link className="link" href="/shop">{t.seeAll}</Link>}
        </div>
        {products.length ? (
          <Rail prev={t.prev} next={t.next} label={t.fresh}>{products.slice(0, 12).map((p) => <ProductCard key={p.id} p={p} />)}</Rail>
        ) : (
          <div className="wrap"><p className="measure" style={{ margin: "14px 0 24px" }}>{t.emptyText}</p><Link className="btn" href="/contact">{t.emptyBtn}</Link></div>
        )}
      </section>

      <section className="story">
        <div className="wrap">
          <h2>{t.aboutTitle}</h2>
          <Reading text={pick(s.aboutEn, s.aboutHi)} />
          <Link className="link" href="/about">{t.readMore}</Link>
          {promises.length > 0 && <div className="promise"><h3>{t.promises}</h3><ul>{promises.map((p) => <li key={p}>{p}</li>)}</ul></div>}
        </div>
      </section>

      <Lift text={t.shutter}>
        <div className="lift-say">
          <h2>{t.joinTitle}</h2>
          <p>{t.joinText}</p>
          <Link className="btn" href="/distributor">{t.joinBtn}</Link>
        </div>
        <div className="hand" aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {hand.map((p) => <img key={p.id} src={`/media/${p.photos[0]}`} alt="" loading="lazy" decoding="async" />)}
        </div>
      </Lift>
    </Site>
  );
}
