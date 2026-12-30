"use client";
import { useEffect } from "react";

/* One listener for the whole site: product photos lean toward the mouse. */
export function Tilt() {
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) return;
    let last: HTMLElement | null = null;
    const move = (e: PointerEvent) => {
      const pic = (e.target as Element | null)?.closest?.(".good")?.querySelector<HTMLElement>(".pic") ?? null;
      if (last && last !== pic) { last.style.removeProperty("--rx"); last.style.removeProperty("--ry"); }
      last = pic;
      if (!pic) return;
      const r = pic.getBoundingClientRect();
      const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
      pic.style.setProperty("--ry", `${(x - 0.5) * 18}deg`);
      pic.style.setProperty("--rx", `${(0.5 - y) * 14}deg`);
      pic.style.setProperty("--gx", `${x * 100}%`);
      pic.style.setProperty("--gy", `${y * 100}%`);
    };
    addEventListener("pointermove", move, { passive: true });
    return () => removeEventListener("pointermove", move);
  }, []);
  return null;
}
