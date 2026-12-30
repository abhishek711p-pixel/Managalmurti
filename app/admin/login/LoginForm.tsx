"use client";
import { useActionState } from "react";
import { login } from "../actions";

export function LoginForm() {
  const [state, action, busy] = useActionState(login, {});
  return (
    <form className="form" action={action}>
      <label className="field"><span>Password</span>
        <input type="password" name="password" autoComplete="current-password" required autoFocus aria-invalid={!!state.error} />
      </label>
      {state.error && <p className="err" role="alert">{state.error}</p>}
      <div><button className="btn" disabled={busy}>Log in</button></div>
    </form>
  );
}
