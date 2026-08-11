"use client";

import { useActionState } from "react";
import { login } from "@/lib/auth/actions";

export default function LoginForm({ next }: { next: string }) {
  const [state, formAction, pending] = useActionState(login, undefined);

  return (
    <form action={formAction} className="login-form">
      <h1>MyBeach Revenue Dashboard</h1>
      <input type="hidden" name="next" value={next} />
      <label htmlFor="password">Password</label>
      <input
        id="password"
        name="password"
        type="password"
        autoFocus
        required
        placeholder="Enter dashboard password"
      />
      {state?.error && <div className="err">{state.error}</div>}
      <button type="submit" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
