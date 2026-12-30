"use client";
import Link from "next/link";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { CATEGORIES, type Product } from "@/lib/types";
import { deleteProduct, submitProduct, type ProductState } from "../../actions";

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}{error && <span className="err">{error}</span>}</label>;
}

function SizeRows({ start, fresh, error }: { start: { size: string; stock: number }[]; fresh: boolean; error?: string }) {
  const [rows, setRows] = useState(() => start.map((r, i) => ({ key: i, size: r.size, stock: fresh ? "" : String(r.stock) })));
  const next = useRef(start.length);
  const single = rows.length === 1;
  return (
    <div className="field"><span className="as-label">Stock</span>
      <div className="size-rows">
        {rows.map((r, i) => (
          <div key={r.key}>
            <label><small>Size{single && ", if it has one"}</small><input name="size" defaultValue={r.size} maxLength={40} placeholder={single ? "" : "S"} /></label>
            <label><small>Pieces</small><input name="stock" inputMode="numeric" defaultValue={r.stock} maxLength={6} aria-invalid={Boolean(error)} /></label>
            {!single && <button type="button" className="quiet red" aria-label={`Remove size ${i + 1}`} onClick={() => setRows(rows.filter((x) => x.key !== r.key))}>Remove</button>}
          </div>
        ))}
      </div>
      <div><button type="button" className="quiet" onClick={() => setRows([...rows, { key: next.current++, size: "", stock: "" }])}>Add a size</button></div>
      {error && <span className="err">{error}</span>}
    </div>
  );
}

export function ProductForm({ product: p }: { product?: Product }) {
  const [state, action, busy] = useActionState<ProductState, FormData>(submitProduct, {});
  const [cat, setCat] = useState<string>(p?.category ?? "");
  const [sure, setSure] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const e = state.errors ?? {};

  useEffect(() => {
    if (state.errors) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [state]);

  return (
    <form ref={form} className="form" noValidate onSubmit={(ev) => {
      ev.preventDefault();
      const data = new FormData(ev.currentTarget);
      startTransition(() => action(data));
    }}>
      {p && <input type="hidden" name="id" value={p.id} />}
      <fieldset>
        <legend>Product</legend>
        <Field label="Name" error={e.name}><input name="name" defaultValue={p?.name} maxLength={120} aria-invalid={!!e.name} /></Field>
        <Field label="Name in Hindi" hint="Optional. If empty, the first name is shown."><input name="nameHi" lang="hi" defaultValue={p?.nameHi} maxLength={120} /></Field>
        <Field label="Category" error={e.category}>
          <select name="category" value={cat} onChange={(ev) => setCat(ev.target.value)} aria-invalid={!!e.category}>
            <option value="" disabled>Choose one</option>{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.en}</option>)}
          </select>
        </Field>
        {cat === "baby" && <p className="note warn">Baby milk, baby food and feeding bottles may not be advertised, discounted or promoted in India. Ask a lawyer before you list any of them.</p>}
        <Field label="Description" hint="Optional. Material, what is in the box, how to use or wash it."><textarea name="description" defaultValue={p?.description} maxLength={3000} /></Field>
      </fieldset>
      <fieldset>
        <legend>Price and stock</legend>
        <div className="two">
          <Field label="MRP (₹)" error={e.mrp}><input name="mrp" inputMode="decimal" defaultValue={p && p.mrp / 100} aria-invalid={!!e.mrp} /></Field>
          <Field label="Selling price (₹)" error={e.price}><input name="price" inputMode="decimal" defaultValue={p && p.price / 100} aria-invalid={!!e.price} /></Field>
        </div>
        <SizeRows start={p?.variants ?? [{ size: "", stock: 0 }]} fresh={!p} error={e.stock} />
        <div className="two">
          <Field label="GST percent" hint="Already inside the price. Needed for a tax invoice." error={e.gstRate}><input name="gstRate" inputMode="decimal" defaultValue={p?.gstRate ?? ""} maxLength={6} aria-invalid={!!e.gstRate} /></Field>
          <Field label="HSN code" hint="Optional" error={e.hsn}><input name="hsn" inputMode="numeric" defaultValue={p?.hsn} maxLength={8} aria-invalid={!!e.hsn} /></Field>
        </div>
      </fieldset>
      <fieldset>
        <legend>Photos</legend>
        {!!p?.photos.length && (
          <div className="photos">
            {p.photos.map((f, i) => (
              <figure key={f}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/media/${f}`} alt={`Photo ${i + 1}`} loading="lazy" decoding="async" />
                <label><input type="radio" name="cover" value={f} defaultChecked={i === 0} /> Main photo</label>
                <label><input type="checkbox" name="dropPhoto" value={f} /> Remove</label>
              </figure>
            ))}
          </div>
        )}
        <Field label="Add photos" hint="Up to 5 photos, 5 MB each. JPG, PNG or WebP." error={e.photos}>
          <input type="file" name="photos" multiple accept="image/jpeg,image/png,image/webp" aria-invalid={!!e.photos} />
        </Field>
      </fieldset>
      <fieldset>
        <legend>Label details</legend>
        <Field label="Made or packed by" hint="Name and address printed on the pack."><textarea name="madeBy" defaultValue={p?.madeBy} maxLength={300} style={{ minHeight: 76 }} /></Field>
        <div className="two">
          <Field label={`Net quantity${cat === "grocery" ? "" : ", if printed on the pack"}`} hint="For example 500 g, 1 kg, 750 ml, 4 pieces" error={e.netQuantity}><input name="netQuantity" defaultValue={p?.netQuantity} maxLength={40} aria-invalid={!!e.netQuantity} /></Field>
          <Field label="Food mark" hint="Only for food" error={e.food}><select name="food" defaultValue={p?.food ?? ""} aria-invalid={!!e.food}><option value="">Not food</option><option value="veg">Vegetarian</option><option value="nonveg">Non vegetarian</option></select></Field>
        </div>
        <Field label="Ingredients" hint="Copy them from the pack, with allergens. For food and cosmetics."><textarea name="ingredients" defaultValue={p?.ingredients} maxLength={2000} style={{ minHeight: 76 }} /></Field>
        <div className="two">
          <Field label="Country of origin" hint="Full name, for example India"><input name="origin" defaultValue={p?.origin} maxLength={60} /></Field>
          <Field label="Best before or use before" hint="Only if the pack has one"><input name="bestBefore" defaultValue={p?.bestBefore} maxLength={60} /></Field>
        </div>
        <Field label="Imported by" hint="Only for imported goods. Name and address of the importer."><input name="importer" defaultValue={p?.importer} maxLength={300} /></Field>
      </fieldset>
      <fieldset className="radio">
        <legend>Website</legend>
        <div>
          <label><input type="radio" name="live" value="yes" defaultChecked={p?.live ?? true} /> Show in the shop</label>
          <label><input type="radio" name="live" value="no" defaultChecked={p ? !p.live : false} /> Keep hidden</label>
        </div>
      </fieldset>
      {Object.keys(e).length > 0 && <p className="err" role="alert">{e.form ?? "Not saved yet. Fix the fields marked in red."}</p>}
      <div className="bar">
        <button className="btn" disabled={busy}>{busy ? "Saving" : "Save product"}</button>
        <Link className="link" href="/admin/products">Cancel</Link>
        {p && !sure && <button type="button" className="quiet red" onClick={() => setSure(true)}>Delete product</button>}
      </div>
      {p && sure && (
        <div className="bar" role="alert">
          <span>Delete {p.name} and its photos? This cannot be undone.</span>
          <button type="button" className="quiet red" onClick={() => startTransition(() => deleteProduct(p.id))}>Yes, delete</button>
          <button type="button" className="quiet" onClick={() => setSure(false)}>Keep it</button>
        </div>
      )}
    </form>
  );
}
