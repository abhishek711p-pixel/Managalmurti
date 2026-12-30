"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/* Phone menu. Closes after a link is used, on Escape, and on a tap outside. */
export function Menu({ label, children }: { label: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const path = usePathname();
  useEffect(() => { ref.current?.removeAttribute("open"); }, [path]);
  useEffect(() => {
    const close = (e: Event) => {
      const d = ref.current;
      if (!d?.open) return;
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !d.contains(e.target as Node)) d.open = false;
    };
    document.addEventListener("keydown", close);
    document.addEventListener("pointerdown", close);
    return () => { document.removeEventListener("keydown", close); document.removeEventListener("pointerdown", close); };
  }, []);
  return (
    <details className="menu" ref={ref}>
      <summary>{label}</summary>
      <div className="menu-in" onClick={(e) => { if ((e.target as Element).closest("a")) ref.current!.open = false; }}>{children}</div>
    </details>
  );
}
