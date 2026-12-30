"use client";
import { useState, useTransition } from "react";
import { countStock } from "../../actions";

export function StockCell({ id, size, stock, name }: { id: string; size: string; stock: number; name: string }) {
  const [value, setValue] = useState(String(stock));
  const [busy, start] = useTransition();
  const good = /^\d{1,6}$/.test(value);
  return (
    <form className="stock-cell" onSubmit={(e) => { e.preventDefault(); if (good) start(() => countStock(id, size, Number(value))); }}>
      <input inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value.trim())} aria-label={`Pieces of ${name}`} aria-invalid={!good} className={stock === 0 ? "is-zero" : undefined} />
      {value !== String(stock) && <button className="btn" disabled={!good || busy}>{busy ? "Saving" : "Save"}</button>}
    </form>
  );
}
