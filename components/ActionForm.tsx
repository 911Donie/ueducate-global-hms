"use client";

import { startTransition, useActionState, type FormEvent, type ReactNode } from "react";
import type { ActionState } from "@/lib/types";
import { initialState } from "@/lib/form";

interface Props {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  submitLabel: string;
  pendingLabel?: string;
  children: ReactNode;
  className?: string;
}

/**
 * A form wired to a server action. Keeps the user's input when the action
 * returns an error, shows the message, and resets itself after a success.
 */
export function ActionForm({ action, submitLabel, pendingLabel = "Saving…", children, className = "form-stack" }: Props) {
  const [state, formAction, pending] = useActionState(action, initialState);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => formAction(fd));
  }

  return (
    <form onSubmit={onSubmit} className={className} noValidate={false}>
      {/* Re-keying on success remounts the fields, clearing them. */}
      <div key={state.n} style={{ display: "contents" }}>
        {children}
      </div>
      <div role="status" aria-live="polite">
        {state.error && <p className="alert alert-error">{state.error}</p>}
        {state.ok && state.message && <p className="alert alert-success">{state.message}</p>}
        {state.details && state.details.length > 0 && (
          <details className="action-details" open={state.details.length <= 10}>
            <summary>{state.details.length} {state.details.length === 1 ? "row needs" : "rows need"} attention</summary>
            <ul>{state.details.map((d, i) => <li key={i}>{d}</li>)}</ul>
          </details>
        )}
      </div>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? pendingLabel : submitLabel}
        </button>
      </div>
    </form>
  );
}
