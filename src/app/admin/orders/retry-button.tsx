"use client";

import { Button, Callout, Flex } from "@radix-ui/themes";
import { AlertCircle, RotateCw } from "lucide-react";
import { useActionState } from "react";

import { retryOrderAction, type RetryOrderState } from "./actions";

const initialState: RetryOrderState = {};

export function RetryButton({ orderId }: { orderId: string }) {
  const [state, formAction, pending] = useActionState(
    retryOrderAction,
    initialState,
  );

  return (
    <form action={formAction}>
      <Flex direction="column" gap="1" align="start">
        <input type="hidden" name="orderId" value={orderId} />
        <Button type="submit" variant="outline" size="1" disabled={pending}>
          <RotateCw
            className={pending ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"}
            aria-hidden="true"
          />
          {pending ? "Retrying..." : "Retry"}
        </Button>
        {state.error && (
          <Callout.Root color="red" size="1" role="alert">
            <Callout.Icon>
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
            </Callout.Icon>
            <Callout.Text>{state.error}</Callout.Text>
          </Callout.Root>
        )}
      </Flex>
    </form>
  );
}
