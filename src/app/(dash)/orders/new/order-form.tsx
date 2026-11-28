"use client";

import { unstable_rethrow } from "next/navigation";
import {
  startTransition,
  type SubmitEvent,
  useActionState,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { PROVIDER_LABELS } from "@/components/format";
import { MAX_MAILBOXES, MIN_MAILBOXES, PROVIDERS } from "@/schemas/order";

import { createOrderAction, type CreateOrderState } from "./actions";

const inputClass =
  "w-full rounded-md border border-foreground/20 bg-background px-3 py-2 aria-invalid:border-red-500";

const initialState: CreateOrderState = {};

type Values = {
  readonly domain: string;
  readonly provider: string;
  readonly mailboxCount: string;
};

const emptyValues: Values = {
  domain: "",
  provider: PROVIDERS[0],
  mailboxCount: "",
};

/**
 * Keeps the form, and so its idempotency key, when the request itself fails.
 * The order may exist by then, so a second try must send the same key.
 */
async function submitOrder(
  prevState: CreateOrderState,
  formData: FormData,
): Promise<CreateOrderState> {
  try {
    return await createOrderAction(prevState, formData);
  } catch (error) {
    // A successful action redirects by throwing, which must pass through.
    unstable_rethrow(error);
    return {
      error:
        "We could not confirm your order. Press Create order again: the same order is not created twice.",
    };
  }
}

export function OrderForm() {
  const [state, dispatch, pending] = useActionState(submitOrder, initialState);
  const [values, setValues] = useState(emptyValues);
  // The key of the last submit, and the values it was sent with.
  const requestRef = useRef<{ values: string; key: string }>(null);
  // True from a submit until an error comes back. `pending` updates too late
  // to stop a fast second submit.
  const submittedRef = useRef(false);

  useLayoutEffect(() => {
    if (state.error) {
      submittedRef.current = false;
    }
  }, [state]);

  // Calling the action from here, not from the form's `action` prop, stops
  // React from resetting the fields.
  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittedRef.current) {
      return;
    }
    submittedRef.current = true;

    // A repeat of the same order sends the same key, so it is created once.
    const signature = JSON.stringify(values);
    if (requestRef.current?.values !== signature) {
      requestRef.current = { values: signature, key: crypto.randomUUID() };
    }
    const formData = new FormData(event.currentTarget);
    formData.set("idempotencyKey", requestRef.current.key);
    startTransition(() => dispatch(formData));
  }

  function setValue(name: keyof Values, value: string) {
    setValues((current) => ({ ...current, [name]: value }));
  }

  const domainError = state.fields?.["domain"]?.[0];
  const providerError = state.fields?.["provider"]?.[0];
  const mailboxCountError = state.fields?.["mailboxCount"]?.[0];

  return (
    // method="post" keeps the values out of the URL if scripts have not run.
    <form method="post" onSubmit={handleSubmit} className="space-y-4">
      {state.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}

      <label className="block space-y-1">
        <span className="text-sm font-medium">Domain</span>
        <input
          className={inputClass}
          type="text"
          name="domain"
          value={values.domain}
          onChange={(event) => setValue("domain", event.target.value)}
          placeholder="example.com"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          required
          aria-invalid={Boolean(domainError)}
        />
        {domainError && (
          <span className="block text-sm text-red-600 dark:text-red-400">
            {domainError}
          </span>
        )}
      </label>

      <label className="block space-y-1">
        <span className="text-sm font-medium">Provider</span>
        <select
          className={inputClass}
          name="provider"
          value={values.provider}
          onChange={(event) => setValue("provider", event.target.value)}
          aria-invalid={Boolean(providerError)}
        >
          {PROVIDERS.map((provider) => (
            <option key={provider} value={provider}>
              {PROVIDER_LABELS[provider]}
            </option>
          ))}
        </select>
        {providerError && (
          <span className="block text-sm text-red-600 dark:text-red-400">
            {providerError}
          </span>
        )}
      </label>

      <label className="block space-y-1">
        <span className="text-sm font-medium">Mailbox count</span>
        <input
          className={inputClass}
          type="number"
          name="mailboxCount"
          value={values.mailboxCount}
          onChange={(event) => setValue("mailboxCount", event.target.value)}
          min={MIN_MAILBOXES}
          max={MAX_MAILBOXES}
          step={1}
          required
          aria-invalid={Boolean(mailboxCountError)}
        />
        {mailboxCountError && (
          <span className="block text-sm text-red-600 dark:text-red-400">
            {mailboxCountError}
          </span>
        )}
      </label>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-foreground px-3 py-2 font-medium text-background disabled:opacity-50"
      >
        {pending ? "Creating order..." : "Create order"}
      </button>
    </form>
  );
}
