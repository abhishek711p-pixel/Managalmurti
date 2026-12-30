"use client";
import { useEffect, useState } from "react";

let opened = false;

/* The shop shutter that rolls up on the first visit. Pure CSS, so it opens even if scripts are slow. */
export function Opening({ name }: { name: string }) {
  const [show] = useState(() => !opened);
  useEffect(() => { opened = true; }, []);
  if (!show) return null;
  return <div className="opening shutter" aria-hidden><b>{name}</b><i /></div>;
}
