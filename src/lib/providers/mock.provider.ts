import { createHash } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";

import {
  type CreatedMailbox,
  createProviderError,
  type MailboxProvider,
} from "@/lib/providers/mailbox.provider";
import type { Provider } from "@/schemas/order.schema";

export type MockOptions = {
  readonly minDelayMs: number;
  readonly maxDelayMs: number;
  /** Between 0 and 1. */
  readonly failureRate: number;
  /** Returns a number from 0 up to 1. Replaced in tests. */
  readonly random: () => number;
};

const DEFAULTS: MockOptions = {
  minDelayMs: 2000,
  maxDelayMs: 4000,
  failureRate: 0.2,
  random: Math.random,
};

/** Stands in for a real provider API: slow, and sometimes failing. */
export function createMockMailboxProvider(
  config: {
    readonly name: Provider;
    readonly idPrefix: string;
    readonly failureMessage: string;
  },
  options: Partial<MockOptions> = {},
): MailboxProvider {
  const resolved = { ...DEFAULTS, ...options };

  return {
    name: config.name,

    async createMailbox(address: string): Promise<CreatedMailbox> {
      const { minDelayMs, maxDelayMs, failureRate, random } = resolved;
      await sleep(minDelayMs + random() * (maxDelayMs - minDelayMs));

      if (random() < failureRate) {
        throw createProviderError(config.failureMessage);
      }
      // Derived from the address, so a repeated call returns the same ID.
      const hash = createHash("sha256").update(address).digest("hex");
      return { externalId: `${config.idPrefix}-${hash.slice(0, 16)}` };
    },
  };
}
