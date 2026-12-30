"use client";
import Link from "next/link";
import { useEffect, useRef, type CSSProperties } from "react";
import type { Show } from "@/components/three/show";

/* eslint-disable @next/next/no-img-element */
type World = {
  id: string; name: string; color: string; model: string; still: string; line: string; see: string;
  goods: { slug: string; name: string; price: string; photo?: string }[];
};
type Props = { lang: string; brand: string; title: string; text: string; button: string; drag: string; label: string; worlds: World[] };

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/* Hindi letters join along the top line, so a Hindi word always moves as one piece. */
function Word({ text, lang }: { text: string; lang: string }) {
  const parts = lang === "hi" ? [text] : [...text];
  const size = Math.min(30, 92 / (text.length * 0.64));
  return (
    <span className="word" aria-hidden style={{ fontSize: `${size}vw` }}>
      {parts.map((c, i) => <span key={i} className="glyph"><i>{c === " " ? "\u00a0" : c}</i></span>)}
    </span>
  );
}

export function Showcase({ lang, brand, title, text, button, drag, label, worlds }: Props) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = root.current!, cv = canvas.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const html = document.documentElement;
    const pin = el.querySelector<HTMLElement>(".show-pin")!;
    const panels = [...el.querySelectorAll<HTMLElement>(".world")].map((w) => ({
      bg: w.querySelector<HTMLElement>(".world-bg")!,
      copy: w.querySelector<HTMLElement>(".world-copy")!,
      word: w.querySelector<HTMLElement>(".word")!,
      glyphs: [...w.querySelectorAll<HTMLElement>(".glyph > i")],
    }));
    const tabs = [...el.querySelectorAll<HTMLElement>(".show-nav button")];
    const last = worlds.length;
    let show: Show | null = null, frame = 0, then = 0, p = -1, gone = false, onScreen = true;
    const pointer = { x: 0, y: 0 };

    const progress = () => clamp(-el.getBoundingClientRect().top / Math.max(1, el.offsetHeight - pin.offsetHeight)) * last;

    const fit = () => panels.forEach(({ word }) => {
      word.style.fontSize = "100px";
      const w = word.getBoundingClientRect().width || 1;
      const phone = pin.clientWidth < pin.clientHeight;
      word.style.fontSize = `${Math.min((pin.clientWidth * (phone ? 0.93 : 0.95) * 100) / w, pin.clientHeight * (phone ? 0.3 : 0.5))}px`;
    });

    const paint = () => {
      panels.forEach(({ bg, copy, glyphs }, i) => {
        const up = i === 0 ? 1 : ease(i - 0.78, i - 0.3, p);
        bg.style.clipPath = up >= 1 ? "none" : `inset(${(1 - up) * 100}% 0 0 0)`;
        bg.style.visibility = up <= 0 || (i < last && ease(i + 0.22, i + 0.7, p) >= 1) ? "hidden" : "visible";
        glyphs.forEach((g, n) => {
          const k = i === 0 ? 1 : ease(i - 0.62 + n * 0.022, i - 0.24 + n * 0.022, p);
          const away = i === last ? 0 : ease(i + 0.2, i + 0.7, p);
          g.style.transform = `translate3d(0, ${(1 - k) * 105 - away * 28}%, 0)`;
        });
        const inn = i === 0 ? 1 : ease(i - 0.4, i - 0.16, p);
        const out = i === last ? 0 : ease(i + 0.12, i + 0.36, p);
        copy.style.visibility = inn * (1 - out) > 0.01 ? "visible" : "hidden";
        copy.style.opacity = String(inn * (1 - out));
        copy.style.transform = `translate3d(0, ${(1 - inn) * 56 - out * 56}px, 0)`;
      });
      tabs.forEach((b, i) => {
        b.style.setProperty("--k", String(clamp(p - i)));
        if (Math.round(p) === i + 1) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current");
      });
    };

    const tone = () => {
      const end = el.getBoundingClientRect().bottom;
      html.dataset.tone = end < 70 ? "solid" : p > 0.64 ? "light" : "ink";
      pin.dataset.ink = p > 0.5 ? "light" : "dark";
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - then) / 1000 || 0.016);
      then = now;
      const goal = progress();
      const next = p < 0 ? goal : p + (goal - p) * (1 - Math.exp(-dt * 9));
      const moved = Math.abs(next - p) > 0.0004;
      p = Math.abs(goal - next) < 0.0004 ? goal : next;
      if (moved) paint();
      tone();
      show?.render(p, dt, pointer);
    };
    const run = (on: boolean) => { cancelAnimationFrame(frame); if (on) { then = performance.now(); frame = requestAnimationFrame(tick); } };

    const resize = () => { fit(); show?.resize(); p = -1; };
    document.fonts.ready.then(() => { if (!gone) resize(); });
    const ro = new ResizeObserver(resize);
    ro.observe(pin);
    const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; if (!onScreen) html.dataset.tone = "solid"; run(onScreen && !document.hidden); });
    io.observe(el);
    const seen = () => run(onScreen && !document.hidden);
    document.addEventListener("visibilitychange", seen);

    import("@/components/three/show")
      .then(({ createShow }) => { if (!gone) { show = createShow(cv, worlds.map((w) => w.model)); el.classList.add("live"); } })
      .catch((e) => { console.error("3D is not available, showing photos", e); el.classList.add("flat"); });

    /* drag sideways to turn, scroll vertically as usual */
    let held = false, lastX = 0, lastT = 0;
    const down = (e: PointerEvent) => {
      if ((e.target as Element).closest("a, button") || e.button !== 0) return;
      held = true; lastX = e.clientX; lastT = e.timeStamp;
      pin.classList.add("held");
    };
    const move = (e: PointerEvent) => {
      pointer.x = (e.clientX / innerWidth) * 2 - 1;
      pointer.y = (e.clientY / innerHeight) * 2 - 1;
      if (!held) return;
      show?.drag(p, e.clientX - lastX, (e.timeStamp - lastT) / 1000);
      lastX = e.clientX; lastT = e.timeStamp;
    };
    const up = () => { held = false; pin.classList.remove("held"); };
    pin.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);

    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      ro.disconnect(); io.disconnect();
      document.removeEventListener("visibilitychange", seen);
      pin.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      el.classList.remove("live", "flat");
      show?.dispose();
      delete html.dataset.tone;
    };
  }, [worlds, lang]);

  const go = (i: number) => {
    const el = root.current!;
    const step = (el.offsetHeight - innerHeight) / worlds.length;
    scrollTo({ top: el.getBoundingClientRect().top + scrollY + step * i, behavior: "smooth" });
  };

  return (
    <section className="show" ref={root}>
      <div className="show-pin" data-ink="dark">
        <div className="world world-open">
          <div className="world-bg" style={{ "--c": "var(--gold)" } as CSSProperties}><Word text={brand} lang={lang} /></div>
          <div className="world-copy">
            <h1>{title}</h1>
            <div className="world-side">
              <p>{text}</p>
              <Link className="btn" href="/shop">{button}</Link>
            </div>
          </div>
        </div>
        {worlds.map((w) => (
          <div className="world" key={w.id}>
            <div className="world-bg" style={{ "--c": w.color } as CSSProperties}>
              <Word text={w.name} lang={lang} />
              <img className="still" src={w.still} alt="" loading="lazy" decoding="async" />
            </div>
            <div className="world-copy">
              <div className="world-say">
                <h2>{w.line}</h2>
                <Link className="btn btn-white" href={`/shop?category=${w.id}`} style={{ "--c": w.color } as CSSProperties}>{w.see}</Link>
              </div>
              {w.goods.length > 0 && (
                <ul className="minis">
                  {w.goods.map((g) => (
                    <li key={g.slug}><Link href={`/product/${g.slug}`}>{g.photo && <img src={`/media/${g.photo}`} alt="" loading="lazy" decoding="async" />}<span>{g.name}<b>{g.price}</b></span></Link></li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ))}
        <canvas ref={canvas} aria-hidden />
        <p className="show-drag" aria-hidden>{drag}</p>
        <nav className="show-nav" aria-label={label}>
          {worlds.map((w, i) => <button key={w.id} type="button" onClick={() => go(i + 1)}>{w.name}</button>)}
        </nav>
      </div>
    </section>
  );
}
