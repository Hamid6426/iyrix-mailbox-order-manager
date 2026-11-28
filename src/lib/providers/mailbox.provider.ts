import type { Provider } from "@/schemas/order.schema";

export type CreatedMailbox = {
  /** The provider's ID for the mailbox. */
  readonly externalId: string;
};

/** What the worker needs from any mailbox provider. */
export type MailboxProvider = {
  readonly name: Provider;

  /**
   * Must be safe to call again for the same address and return the same
   * mailbox: the worker repeats a call when it cannot know the first result.
   *
   * @throws ProviderError when the provider could not create the mailbox.
   */
  createMailbox(address: string): Promise<CreatedMailbox>;
};

export type ProviderRegistry = Readonly<Record<Provider, MailboxProvider>>;

/** A failure reported by a provider. Customers and admins see its message. */
export type ProviderError = Error & {
  readonly name: "ProviderError";
};

export function createProviderError(message: string): ProviderError {
  return Object.assign(new Error(message), {
    name: "ProviderError" as const,
  });
}

export function isProviderError(error: unknown): error is ProviderError {
  return error instanceof Error && error.name === "ProviderError";
}
