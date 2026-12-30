"use client";
import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useRef, useTransition } from "react";
import { saveProduct } from "@/app/shop-actions";

/* The bookmark on a product. Needs login, then comes back to the same page and saves it. */
export function SaveButton({ id, on, save, unsave, text }: { id: string; on: boolean; save: string; unsave: string; text?: [string, string] }) {
  const [now, setNow] = useOptimistic(on);
  const [, start] = useTransition();
  const router = useRouter();
  const set = (want: boolean) => start(async () => {
    setNow(want);
    if (!(await saveProduct(id, want)).login) return;
    const back = new URL(location.href);
    back.searchParams.set("save", id);
    router.push(`/account/login?next=${encodeURIComponent(back.pathname + back.search)}`);
  });
  const back = useRef(false);
  useEffect(() => {
    const here = new URL(location.href);
    if (back.current || here.searchParams.get("save") !== id) return;
    back.current = true;
    here.searchParams.delete("save");
    /* after the router has started, or it would put the old address back */
    setTimeout(() => { history.replaceState(null, "", here.pathname + here.search); set(true); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <button type="button" className={text ? "save save-text" : "save"} aria-pressed={now} aria-label={now ? unsave : save} onClick={() => set(!now)}>
      <svg viewBox="0 0 24 24" aria-hidden><path d="M6 4h12v16.5l-6-4.5-6 4.5z" /></svg>{text && <span>{now ? text[1] : text[0]}</span>}
    </button>
  );
}
