import { createHash } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";

import type { Provider } from "../domain/order";
import {
  type CreatedMailbox,
  type MailboxProvider,
  ProviderError,
} from "./mailbox-provider";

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
export abstract class MockMailboxProvider implements MailboxProvider {
  abstract readonly name: Provider;
  protected abstract readonly idPrefix: string;
  protected abstract readonly failureMessage: string;

  private readonly options: MockOptions;

  constructor(options: Partial<MockOptions> = {}) {
    this.options = { ...DEFAULTS, ...options };
  }

  async createMailbox(address: string): Promise<CreatedMailbox> {
    const { minDelayMs, maxDelayMs, failureRate, random } = this.options;
    await sleep(minDelayMs + random() * (maxDelayMs - minDelayMs));

    if (random() < failureRate) {
      throw new ProviderError(this.failureMessage);
    }
    // Derived from the address, so a repeated call returns the same ID.
    const hash = createHash("sha256").update(address).digest("hex");
    return { externalId: `${this.idPrefix}-${hash.slice(0, 16)}` };
  }
}
