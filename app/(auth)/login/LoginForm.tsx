"use client";

import Link from "next/link";
import { startTransition, useActionState, type FormEvent } from "react";
import { loginAction } from "@/lib/actions/auth";
import { initialState } from "@/lib/form";
import { PasswordInput } from "@/components/PasswordInput";

/** One login for admins, teachers and students: the account decides which portal opens. */
export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAction, initialState);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => formAction(fd));
  }

  return (
    <form onSubmit={onSubmit} className="form-stack">
      <div className="field">
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" className="input" autoComplete="email" required />
      </div>
      <div className="field">
        <div className="row between">
          <label htmlFor="password">Password</label>
          <Link href="/forgot-password" className="small">Forgot password?</Link>
        </div>
        <PasswordInput id="password" name="password" autoComplete="current-password" required />
      </div>
      <div role="status" aria-live="polite">
        {state.error && <p className="alert alert-error">{state.error}</p>}
      </div>
      <button type="submit" className="btn btn-primary btn-lg" disabled={pending}>
        {pending ? "Logging in…" : "Log in"}
      </button>
      <p className="alert alert-info small">
        Demo accounts: admin <strong>admin@hmcampus.edu</strong> / Admin@123, teacher{" "}
        <strong>teacher@hmcampus.edu</strong> / Teacher@123, student <strong>student@hmcampus.edu</strong> / Student@123
      </p>
    </form>
  );
}
