"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { addToBag, checkPin } from "@/app/shop-actions";
import { fill } from "@/lib/format";
import type { ShopText } from "@/lib/i18n-shop";

type Words = Pick<ShopText, "pickSize" | "quantity" | "less" | "more" | "add" | "adding" | "added" | "viewBag" | "buyNow" | "pinCheck" | "pin" | "check">;
type Props = { id: string; variants: { size: string; stock: number }[]; max: number; open: boolean; t: Words; sizes: string; out: string; low: string; ready: string };

/* The product photo flies into the bag, so it is clear where it went. */
function fly() {
  const from = document.querySelector<HTMLElement>(".stand img, .stand canvas"), to = [...document.querySelectorAll<HTMLElement>(".bag-link:not(.saved-link)")].find((b) => b.offsetParent);
  if (!from || !to || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  const img = document.createElement("img");
  img.src = document.querySelector<HTMLImageElement>(".thumbs img, .stand img")?.src ?? "";
  if (!img.src) return;
  const h = Math.min(a.height, 360), w = h * 0.8, x = a.left + (a.width - w) / 2, y = Math.max(80, a.top + (a.height - h) / 2);
  Object.assign(img.style, { position: "fixed", left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px`, objectFit: "cover", zIndex: "70", pointerEvents: "none" });
  img.alt = "";
  document.body.append(img);
  const dx = b.left + b.width / 2 - (x + w / 2), dy = b.top + b.height / 2 - (y + h / 2);
  img.animate([
    { transform: "none", opacity: 1 },
    { transform: `translate(${dx * 0.45}px, ${dy * 0.5 - 90}px) scale(.55) rotate(-8deg)`, opacity: 1, offset: 0.5 },
    { transform: `translate(${dx}px, ${dy}px) scale(.06) rotate(14deg)`, opacity: 0.5 },
  ], { duration: 750, easing: "cubic-bezier(.5, 0, .3, 1)" }).finished.finally(() => {
    img.remove();
    to.animate([{ transform: "scale(1)" }, { transform: "scale(1.28)" }, { transform: "scale(1)" }], { duration: 320, easing: "ease-out" });
  });
}

export function Buy({ id, variants, max, open, t, sizes, out, low, ready }: Props) {
  const only = variants.length === 1 ? variants[0] : null;
  const [size, setSize] = useState<string | null>(only ? only.size : null);
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState<{ text: string; good: boolean } | null>(null);
  const [need, setNeed] = useState(false);
  const [busy, start] = useTransition();
  const router = useRouter();
  const group = useRef<HTMLFieldSetElement>(null);
  const stock = variants.find((v) => v.size === size)?.stock ?? 0;
  const top = Math.min(max, stock || max);

  const add = (then?: string) => {
    if (size === null) { setNeed(true); group.current?.querySelector<HTMLElement>("input:not(:disabled)")?.focus(); return; }
    put(size, qty, then);
  };
  function put(size: string, qty: number, then?: string) {
    start(async () => {
      const r = await addToBag(id, size, qty);
      /* the login page brings them back here with the same choice, see below */
      if (r.login) { router.push(`/account/login?next=${encodeURIComponent(`${location.pathname}?${new URLSearchParams({ do: then ? "buy" : "bag", size, qty: String(qty) })}`)}`); return; }
      if (r.ok && then) { router.push(then); return; }
      setNote({ text: r.message ?? t.added, good: r.ok });
      if (r.ok) fly();
    });
  }
  /* back from login: finish what they had started */
  const back = useRef(false);
  useEffect(() => {
    const q = new URLSearchParams(location.search), act = q.get("do"), v = variants.find((x) => x.size === (q.get("size") ?? ""));
    if (back.current || !v || (act !== "bag" && act !== "buy")) return;
    back.current = true;
    const n = Math.min(max, Math.max(1, Number(q.get("qty")) || 1));
    /* after the router has started, or it would put the old address back and a refresh would add it twice */
    setTimeout(() => {
      history.replaceState(null, "", location.pathname);
      setSize(v.size); setQty(n);
      put(v.size, n, act === "buy" ? "/checkout" : undefined);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!open || variants.every((v) => v.stock === 0)) return null;
  return (
    <div className="buy">
      {!only && (
        <fieldset className="size-pick" ref={group}>
          <legend>{sizes}</legend>
          <div>{variants.map((v) => (
            <label key={v.size}><input type="radio" name="size" checked={size === v.size} disabled={v.stock === 0} onChange={() => { setSize(v.size); setNeed(false); setQty(1); setNote(null); }} /><span title={v.stock ? undefined : out}>{v.size}</span></label>
          ))}</div>
          {need && <p className="err" role="alert">{t.pickSize}</p>}
        </fieldset>
      )}
      {size !== null && <p className={stock <= 5 ? "stock-out" : "soft"}>{stock <= 5 ? fill(low, { n: stock }) : ready}</p>}
      <div className="buy-row">
        <div className="qty" role="group" aria-label={t.quantity}>
          <button type="button" aria-label={t.less} disabled={qty <= 1} onClick={() => setQty(qty - 1)}>−</button>
          <output aria-live="polite">{qty}</output>
          <button type="button" aria-label={t.more} disabled={qty >= top} onClick={() => setQty(qty + 1)}>+</button>
        </div>
        <button type="button" className="btn btn-big" disabled={busy} onClick={() => add()}>{busy ? t.adding : t.add}</button>
        <button type="button" className="btn btn-line btn-big" disabled={busy} onClick={() => add("/checkout")}>{t.buyNow}</button>
      </div>
      <p className="buy-note" role="status">{note && <><span className={note.good ? "good-text" : "err"}>{note.text}</span> {note.good && <Link className="link" href="/bag">{t.viewBag}</Link>}</>}</p>
      <PinCheck t={t} />
    </div>
  );
}

function PinCheck({ t }: { t: Words }) {
  const [r, setR] = useState<{ ok: boolean; message: string } | null>(null);
  const [busy, start] = useTransition();
  return (
    <form className="pin" onSubmit={(e) => { e.preventDefault(); const pin = String(new FormData(e.currentTarget).get("pin")).replace(/\s/g, ""); start(async () => setR(await checkPin(pin))); }}>
      <label htmlFor="pin-check">{t.pinCheck}</label>
      <div><input id="pin-check" name="pin" inputMode="numeric" autoComplete="postal-code" maxLength={7} placeholder={t.pin} aria-invalid={r ? !r.ok : undefined} /><button className="btn btn-line" disabled={busy}>{t.check}</button></div>
      <p role="status" className={r?.ok ? "good-text" : "err"}>{r?.message}</p>
    </form>
  );
}
