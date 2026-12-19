"use client";

import Link from "next/link";
import { startTransition, useActionState, type FormEvent } from "react";
import { resetPasswordAction } from "@/lib/actions/auth";
import { initialState } from "@/lib/form";
import { PasswordInput } from "@/components/PasswordInput";

export function ResetForm() {
  const [state, formAction, pending] = useActionState(resetPasswordAction, initialState);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => formAction(fd));
  }

  if (state.ok) {
    return (
      <div className="form-stack">
        <p className="alert alert-success" role="status">{state.message}</p>
        <Link href="/login" className="btn btn-primary btn-lg">Go to log in</Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="form-stack">
      <div className="field">
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" className="input" autoComplete="email" required />
      </div>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="dob">Date of birth</label>
          <input id="dob" name="dob" type="date" className="input" autoComplete="bday" required min="1920-01-01" />
        </div>
        <div className="field">
          <label htmlFor="phone">Phone number</label>
          <input id="phone" name="phone" type="tel" className="input" autoComplete="tel" required placeholder="+91 98765 43210" />
        </div>
      </div>
      <div className="field">
        <label htmlFor="password">New password</label>
        <PasswordInput id="password" name="password" autoComplete="new-password" required minLength={8} aria-describedby="pw-hint" />
        <span id="pw-hint" className="hint">At least 8 characters, with a letter and a number.</span>
      </div>
      <div className="field">
        <label htmlFor="confirm">Confirm new password</label>
        <PasswordInput id="confirm" name="confirm" autoComplete="new-password" required minLength={8} />
      </div>
      <div role="status" aria-live="polite">
        {state.error && <p className="alert alert-error">{state.error}</p>}
      </div>
      <button type="submit" className="btn btn-primary btn-lg" disabled={pending}>
        {pending ? "Resetting…" : "Reset password"}
      </button>
    </form>
  );
}
