"use client";

import {
  Button,
  Callout,
  Flex,
  Select,
  Text,
  TextField,
} from "@radix-ui/themes";
import { AlertCircle } from "lucide-react";
import { unstable_rethrow } from "next/navigation";
import {
  startTransition,
  type SubmitEvent,
  useActionState,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { PROVIDER_LABELS } from "@/lib/format";
import {
  MAX_MAILBOXES,
  MIN_MAILBOXES,
  PROVIDERS,
} from "@/schemas/order.schema";

import { createOrderAction, type CreateOrderState } from "./actions";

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
    <form method="post" onSubmit={handleSubmit}>
      <Flex direction="column" gap="4">
        {state.error && (
          <Callout.Root color="red" role="alert" size="1">
            <Callout.Icon>
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
            </Callout.Icon>
            <Callout.Text>{state.error}</Callout.Text>
          </Callout.Root>
        )}

        <Flex direction="column" gap="1" asChild>
          <label>
            <Text size="2" weight="medium">
              Domain
            </Text>
            <TextField.Root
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
              <Text size="2" color="red">
                {domainError}
              </Text>
            )}
          </label>
        </Flex>

        <Flex direction="column" gap="1">
          <Text as="label" htmlFor="provider-select" size="2" weight="medium">
            Provider
          </Text>
          <Select.Root
            name="provider"
            value={values.provider}
            onValueChange={(value) => setValue("provider", value)}
          >
            <Select.Trigger
              id="provider-select"
              aria-invalid={Boolean(providerError)}
            />
            <Select.Content>
              {PROVIDERS.map((provider) => (
                <Select.Item key={provider} value={provider}>
                  {PROVIDER_LABELS[provider]}
                </Select.Item>
              ))}
            </Select.Content>
          </Select.Root>
          {providerError && (
            <Text size="2" color="red">
              {providerError}
            </Text>
          )}
        </Flex>

        <Flex direction="column" gap="1" asChild>
          <label>
            <Text size="2" weight="medium">
              Mailbox count
            </Text>
            <TextField.Root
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
              <Text size="2" color="red">
                {mailboxCountError}
              </Text>
            )}
          </label>
        </Flex>

        <Button type="submit" disabled={pending} size="3" className="w-full">
          {pending ? "Creating order..." : "Create order"}
        </Button>
      </Flex>
    </form>
  );
}
