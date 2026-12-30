"use client";
import { Children, useEffect, useRef } from "react";

/* A row of products that curves away at both ends. It is a normal scrolling list underneath. */
export function Rail({ children, prev, next, label }: { children: React.ReactNode; prev: string; next: string; label: string }) {
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const ul = list.current!;
    const cards = [...ul.children] as HTMLElement[];
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let queued = 0;
    const bend = () => {
      queued = 0;
      const mid = ul.scrollLeft + ul.clientWidth / 2;
      for (const c of cards) {
        const d = Math.max(-1.3, Math.min(1.3, (c.offsetLeft + c.offsetWidth / 2 - mid) / (ul.clientWidth / 2)));
        const over = Math.sign(d) * Math.max(0, Math.abs(d) - 0.25);
        (c.firstElementChild as HTMLElement).style.transform = `translate3d(${over * 14}px, 0, ${-Math.abs(over) * 170}px) rotateY(${-over * 42}deg)`;
      }
    };
    const ask = () => { if (!queued && !still) queued = requestAnimationFrame(bend); };
    ask();
    ul.addEventListener("scroll", ask, { passive: true });
    const ro = new ResizeObserver(ask);
    ro.observe(ul);

    /* mouse drag; touch already scrolls by itself */
    let from: { x: number; left: number } | null = null, moved = false, v = 0, glide = 0;
    const down = (e: PointerEvent) => { if (e.pointerType !== "mouse" || e.button) return; cancelAnimationFrame(glide); from = { x: e.clientX, left: ul.scrollLeft }; moved = false; v = 0; };
    const move = (e: PointerEvent) => {
      if (!from) return;
      const dx = e.clientX - from.x;
      if (Math.abs(dx) > 6) { moved = true; ul.classList.add("dragging"); }
      if (moved) { v = e.movementX; ul.scrollLeft = from.left - dx; }
    };
    const up = () => {
      if (!from) return;
      from = null;
      const slide = () => { v *= 0.94; ul.scrollLeft -= v; if (Math.abs(v) > 0.5) glide = requestAnimationFrame(slide); else ul.classList.remove("dragging"); };
      if (moved && !still) slide(); else ul.classList.remove("dragging");
    };
    const click = (e: MouseEvent) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } };
    const noGhost = (e: Event) => e.preventDefault();
    ul.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    ul.addEventListener("click", click, true);
    ul.addEventListener("dragstart", noGhost);
    return () => {
      cancelAnimationFrame(queued); cancelAnimationFrame(glide);
      ul.removeEventListener("scroll", ask); ro.disconnect();
      ul.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      ul.removeEventListener("click", click, true);
      ul.removeEventListener("dragstart", noGhost);
    };
  }, []);

  const step = (by: number) => { const ul = list.current!; ul.scrollBy({ left: by * ul.clientWidth * 0.6, behavior: "smooth" }); };
  return (
    <div className="rail">
      <ul ref={list} aria-label={label}>{Children.map(children, (c) => <li><div>{c}</div></li>)}</ul>
      <div className="rail-steps wrap">
        <button type="button" aria-label={prev} onClick={() => step(-1)}><svg viewBox="0 0 24 24" aria-hidden><path d="M15 4 7 12l8 8" /></svg></button>
        <button type="button" aria-label={next} onClick={() => step(1)}><svg viewBox="0 0 24 24" aria-hidden><path d="m9 4 8 8-8 8" /></svg></button>
      </div>
    </div>
  );
}
