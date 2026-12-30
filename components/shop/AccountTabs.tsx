"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

/* Tabs for the account page. The address remembers the tab (#saved), so links and the back button work. */
export function AccountTabs({ tabs }: { tabs: { id: string; label: string; count?: number; panel: React.ReactNode }[] }) {
  const [now, setNow] = useState(tabs[0].id);
  const bar = useRef<HTMLDivElement>(null);
  const [line, setLine] = useState({ x: 0, w: 0 });
  useEffect(() => {
    const read = () => { const h = location.hash.slice(1); if (tabs.some((t) => t.id === h)) setNow(h); };
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, [tabs]);
  useLayoutEffect(() => {
    const place = () => { const b = bar.current?.querySelector<HTMLElement>(`[data-tab="${now}"]`); if (b) setLine({ x: b.offsetLeft, w: b.offsetWidth }); };
    place();
    addEventListener("resize", place);
    return () => removeEventListener("resize", place);
  }, [now]);
  const go = (id: string) => { setNow(id); history.replaceState(null, "", `#${id}`); };
  const keys = (e: React.KeyboardEvent, i: number) => {
    const n = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : null;
    if (n === null) return;
    const t = tabs[(n + tabs.length) % tabs.length];
    go(t.id);
    bar.current?.querySelector<HTMLElement>(`[data-tab="${t.id}"]`)?.focus();
  };
  return (
    <div className="acc-tabs">
      <div className="acc-bar" role="tablist" ref={bar}>
        {tabs.map((t, i) => (
          <button key={t.id} type="button" role="tab" id={`tab-${t.id}`} data-tab={t.id} aria-selected={now === t.id} aria-controls={`panel-${t.id}`} tabIndex={now === t.id ? 0 : -1} onClick={() => go(t.id)} onKeyDown={(e) => keys(e, i)}>
            {t.label}{t.count !== undefined && <span>{t.count}</span>}
          </button>
        ))}
        <i className="acc-line" style={{ transform: `translateX(${line.x}px)`, width: line.w }} aria-hidden />
      </div>
      {tabs.map((t) => (
        <section key={t.id} role="tabpanel" id={`panel-${t.id}`} aria-labelledby={`tab-${t.id}`} hidden={now !== t.id} className="acc-panel">{now === t.id && t.panel}</section>
      ))}
    </div>
  );
}
