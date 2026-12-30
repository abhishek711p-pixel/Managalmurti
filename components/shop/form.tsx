"use client";
import { startTransition, useActionState, useEffect, useRef, type ComponentProps, type ReactNode } from "react";
import type { FormState } from "@/app/shop-actions";

/* Sends a form without clearing it, shows errors, and moves to the first wrong field. */
export function useShopForm(action: (s: FormState, d: FormData) => Promise<FormState>) {
  const [state, send, busy] = useActionState<FormState, FormData>(action, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.errors) (ref.current?.querySelector<HTMLElement>('[aria-invalid="true"]') ?? ref.current?.querySelector<HTMLElement>(".form-err"))?.focus();
  }, [state]);
  const props = {
    ref, noValidate: true,
    onSubmit: (e: React.FormEvent<HTMLFormElement>) => { e.preventDefault(); const d = new FormData(e.currentTarget); startTransition(() => send(d)); },
  };
  return { state, busy, errors: state.errors ?? {}, props };
}

export function Field({ label, note, hint, error, children, ...input }: { label: string; note?: string; hint?: string; error?: string; children?: ReactNode } & ComponentProps<"input">) {
  return (
    <label className="field"><span>{label}{note && <small> ({note})</small>}</span>
      {children ?? <input {...input} aria-invalid={Boolean(error)} />}
      {hint && !error && <small>{hint}</small>}
      {error && <span className="err">{error}</span>}
    </label>
  );
}
export const FormError = ({ children }: { children?: ReactNode }) => (children ? <p className="err form-err" role="alert" tabIndex={-1}>{children}</p> : null);
