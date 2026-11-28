"use client";

import { useActionState } from "react";

import { retryOrderAction, type RetryOrderState } from "./actions";

const initialState: RetryOrderState = {};

export function RetryButton({ orderId }: { orderId: string }) {
  const [state, formAction, pending] = useActionState(
    retryOrderAction,
    initialState,
  );

  return (
    <form action={formAction} className="space-y-1">
      <input type="hidden" name="orderId" value={orderId} />
      <button
        type="submit"
        disabled={pending}
        className="rounded-md border border-foreground/20 px-3 py-1 text-sm font-medium hover:bg-foreground/5 disabled:opacity-50"
      >
        {pending ? "Retrying..." : "Retry"}
      </button>
      {state.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
    </form>
  );
}
