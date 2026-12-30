"use client";
import { useEffect, useRef } from "react";

const clamp = (v: number) => Math.min(1, Math.max(0, v));

/* Calls draw(k) while the element travels up the screen. k is 0 at `from` and 1 at `to` (parts of screen height). */
function useTravel(draw: (el: HTMLElement, k: number) => void, from: number, to: number) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { draw(el, 1); return; }
    let queued = 0;
    const run = () => { queued = 0; draw(el, clamp((from - el.getBoundingClientRect().top / innerHeight) / (from - to))); };
    const ask = () => { if (!queued) queued = requestAnimationFrame(run); };
    run();
    addEventListener("scroll", ask, { passive: true });
    addEventListener("resize", ask);
    return () => { cancelAnimationFrame(queued); removeEventListener("scroll", ask); removeEventListener("resize", ask); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return ref;
}

/* Large text that fills with colour word by word as you read down. */
export function Reading({ text }: { text: string }) {
  const ref = useTravel((el, k) => {
    const words = el.children;
    for (let i = 0; i < words.length; i++) (words[i] as HTMLElement).style.opacity = String(0.16 + 0.84 * clamp(k * (words.length + 4) - i));
  }, 0.85, 0.35);
  return <p className="reading" ref={ref as React.RefObject<HTMLParagraphElement>}>{text.split(/\s+/).filter(Boolean).map((w, i) => <span key={i}>{w} </span>)}</p>;
}

/* A closed shutter that lifts as the section arrives. */
export function Lift({ text, children }: { text: string; children: React.ReactNode }) {
  const ref = useTravel((el, k) => { el.style.setProperty("--lift", String(k * k * (3 - 2 * k))); }, 0.55, 0.02);
  return (
    <section className="lift" ref={ref}>
      <div className="lift-in">{children}</div>
      <div className="lift-door shutter" aria-hidden><b>{text}</b><i /></div>
    </section>
  );
}
