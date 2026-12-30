import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EnquiryForm } from "@/components/EnquiryForm";
import { Gallery } from "@/components/Gallery";
import { Rail } from "@/components/home/Rail";
import { Price, ProductCard } from "@/components/ProductCard";
import { Site } from "@/components/Site";
import { Buy } from "@/components/shop/Buy";
import { SaveButton } from "@/components/shop/SaveButton";
import { savedIds } from "@/lib/customers";
import { fill, indianMobile, inr, paiseOr, unitPrice } from "@/lib/format";
import { getText } from "@/lib/i18n";
import { getLiveProductBySlug, getSettings, listProducts, priorPrice } from "@/lib/store";
import { CATEGORIES, MAX_QTY, MODELS } from "@/lib/types";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getLiveProductBySlug((await params).slug);
  return p ? { title: p.name, description: p.description.slice(0, 155) || undefined } : {};
}

export default async function ProductPage({ params }: Props) {
  const p = await getLiveProductBySlug((await params).slug);
  if (!p) notFound();
  const { t, pick, lang } = await getText();
  const s = await getSettings();
  const wa = indianMobile(s.whatsapp);
  const was = await priorPrice(p.id, p.price), kept = (await savedIds()).has(p.id);
  const charge = paiseOr(s.deliveryCharge, 0), above = paiseOr(s.freeAbove, 0);
  const cat = CATEGORIES.find((c) => c.id === p.category)!;
  const catName = lang === "hi" ? cat.hi : cat.en;
  const more = (await listProducts({ onlyLive: true })).filter((x) => x.category === p.category && x.id !== p.id).slice(0, 8);
  const model = MODELS.find((m) => m === p.model);
  const unit = unitPrice(p.mrp, p.netQuantity);
  const label = p.madeBy || p.origin || p.importer || p.bestBefore || p.netQuantity || p.ingredients || p.food;
  const name = pick(p.name, p.nameHi);
  const ask = lang === "hi" ? `नमस्ते, मुझे ${name} के बारे में जानना है।` : `Hello, I want to know about ${name}.`;
  const { name: labelName, mobile, city, message, optional, send, sending, sentTitle, sentText, consent } = t;

  return (
    <Site>
      <div className="product" style={{ "--c": cat.color } as React.CSSProperties}>
        <Gallery id={p.id} photos={p.photos} name={name} model={model} labels={{ view3d: t.view3d, photo: t.photo, drag: t.drag, loading3d: t.loading3d }} />
        <div className="info">
          <div className="name-row"><h1>{name}</h1><SaveButton id={p.id} on={kept} save={fill(t.s.saveName, { name })} unsave={fill(t.s.unsaveName, { name })} text={[t.s.saveThis, t.s.unsave]} /></div>
          <Price p={p} />
          <p className="soft">{t.taxes}</p>
          {was !== null && <p className="prior">{fill(t.s.prior, { amount: inr(was) })}</p>}
          {p.stock === 0 && <p className="stock-out" style={{ marginTop: 8 }}>{t.out}</p>}
          <Buy id={p.id} variants={p.variants} max={MAX_QTY} open={s.ordersOpen === "yes"} t={t.s} sizes={t.sizes} out={t.out} low={t.lowLeft} ready={t.inStock} />
          <ul className="assure">
            <li>{!charge ? t.s.chargeFree : above ? fill(t.s.chargeFreeAbove, { amount: inr(charge), above: inr(above) }) : fill(t.s.chargeFrom, { amount: inr(charge) })}</li>
            {s.gstScheme === "composition" && s.state && <li>{fill(t.s.stateOnly, { state: s.state })}</li>}
            <li><Link href="/policies/returns">{Number(s.returnDays) > 0 ? fill(t.s.returnDays, { n: s.returnDays }) : t.s.noReturnDays}</Link></li>
          </ul>
          {(p.description || label) && <h2>{t.details}</h2>}
          {p.description && <p className="prose">{p.description}</p>}
          {label && (
            <dl className="facts">
              {p.food && <div><dd className={`food ${p.food}`}><i aria-hidden />{t.s[p.food]}</dd></div>}
              {p.netQuantity && <div><dt>{t.s.netQuantity}</dt><dd>{p.netQuantity}</dd></div>}
              {unit && <div><dt>{t.s.unitPrice}</dt><dd>{unit}</dd></div>}
              {p.ingredients && <div><dt>{t.s.ingredients}</dt><dd>{p.ingredients}</dd></div>}
              {p.madeBy && <div><dt>{t.madeBy}</dt><dd>{p.madeBy}</dd></div>}
              {p.importer && <div><dt>{t.s.importer}</dt><dd>{p.importer}</dd></div>}
              {p.bestBefore && <div><dt>{t.s.bestBefore}</dt><dd>{p.bestBefore}</dd></div>}
              {p.origin && <div><dt>{t.origin}</dt><dd>{p.origin}</dd></div>}
              {p.food && s.fssai && <div><dt>{t.s.fssai}</dt><dd>{s.fssai}</dd></div>}
            </dl>
          )}
          <details className="fold">
            <summary>{t.s.askFirst}</summary>
            <p style={{ marginTop: 8 }}>{t.askText}</p>
            {wa && <p style={{ marginTop: 14 }}><a className="btn btn-line" target="_blank" rel="noopener" href={`https://wa.me/91${wa}?text=${encodeURIComponent(ask)}`}>{t.whatsapp}</a></p>}
            <EnquiryForm type="product" product={p.slug} labels={{ name: labelName, mobile, city, message, optional, send, sending, sentTitle, sentText, consent }} />
          </details>
        </div>
      </div>
      {more.length > 2 && (
        <section className="fresh">
          <div className="wrap row-head"><h2>{t.similar(catName)}</h2></div>
          <Rail prev={t.prev} next={t.next} label={t.similar(catName)}>{more.map((x) => <ProductCard key={x.id} p={x} />)}</Rail>
        </section>
      )}
    </Site>
  );
}
