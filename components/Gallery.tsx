"use client";
import { ViewTransition, useEffect, useRef, useState } from "react";
import type { Spin } from "@/components/three/spin";

/* eslint-disable @next/next/no-img-element */
type Labels = { view3d: string; photo: string; drag: string; loading3d: string };

function Turntable({ model, labels, onFail }: { model: string; labels: Labels; onFail: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<"loading" | "ready">("loading");
  useEffect(() => {
    const cv = canvas.current!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let spin: Spin | null = null, frame = 0, then = 0, gone = false, held = false, x = 0, y = 0, at = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - then) / 1000 || 0.016);
      then = now;
      spin!.render(calm && !held ? 0 : dt);
    };
    import("@/components/three/spin").then((m) => m.createSpin(cv, model)).then((s) => {
      if (gone) return s.dispose();
      spin = s;
      setState("ready");
      frame = requestAnimationFrame(tick);
    }).catch((e) => { console.error("3D view did not load", e); if (!gone) onFail(); });
    const ro = new ResizeObserver(() => spin?.resize());
    ro.observe(cv);
    const down = (e: PointerEvent) => { held = true; x = e.clientX; y = e.clientY; at = e.timeStamp; cv.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => {
      if (!held) return;
      spin?.drag(e.clientX - x, e.pointerType === "mouse" ? e.clientY - y : 0, (e.timeStamp - at) / 1000);
      x = e.clientX; y = e.clientY; at = e.timeStamp;
    };
    const up = () => { held = false; };
    const key = (e: KeyboardEvent) => {
      const by = e.key === "ArrowLeft" ? -40 : e.key === "ArrowRight" ? 40 : 0;
      if (by) { e.preventDefault(); spin?.drag(by, 0, calm ? 9 : 0.1); }
    };
    cv.addEventListener("pointerdown", down); cv.addEventListener("pointermove", move);
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up); cv.addEventListener("keydown", key);
    return () => { gone = true; cancelAnimationFrame(frame); ro.disconnect(); spin?.dispose(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model]);
  return (
    <>
      <canvas ref={canvas} tabIndex={0} role="img" aria-label={labels.view3d} className={state} />
      <p className="turn-note" role="status">{state === "loading" ? labels.loading3d : labels.drag}</p>
    </>
  );
}

export function Gallery({ id, photos, name, model, labels }: { id: string; photos: string[]; name: string; model?: string; labels: Labels }) {
  const [at, setAt] = useState<number | "3d">(0);
  const [can3d, setCan3d] = useState(Boolean(model)); // turned off if this device cannot draw 3D
  return (
    <div className="gallery">
      <ViewTransition name={`photo-${id}`} share="morph" default="none">
        <div className="stand">
          {at === "3d" && model ? <Turntable model={model} labels={labels} onFail={() => { setCan3d(false); setAt(0); }} />
            : photos[at as number] ? <img src={`/media/${photos[at as number]}`} alt={name} /> : <span>{name}</span>}
        </div>
      </ViewTransition>
      {(photos.length > 1 || can3d) && (
        <div className="thumbs">
          {photos.map((p, i) => (
            <button key={p} type="button" aria-pressed={i === at} aria-label={`${labels.photo} ${i + 1}`} onClick={() => setAt(i)}><img src={`/media/${p}`} alt="" loading="lazy" decoding="async" /></button>
          ))}
          {can3d && (
            <button type="button" className="thumb-3d" aria-pressed={at === "3d"} onClick={() => setAt("3d")}>
              <svg viewBox="0 0 48 48" aria-hidden><path d="M24 6 40 15v18L24 42 8 33V15zM8 15l16 9 16-9M24 24v18" /></svg>
              {labels.view3d}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
