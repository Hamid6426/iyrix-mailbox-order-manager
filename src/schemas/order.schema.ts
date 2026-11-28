import { z } from "zod";

export const PROVIDERS = ["GOOGLE", "MICROSOFT"] as const;

export const providerSchema = z.enum(PROVIDERS);

export const MAILBOX_STATUSES = ["PENDING", "ACTIVE", "FAILED"] as const;

export const mailboxStatusSchema = z.enum(MAILBOX_STATUSES);

export const MIN_MAILBOXES = 1;
export const MAX_MAILBOXES = 50;

const MAILBOX_COUNT_MESSAGE = `Enter a whole number from ${MIN_MAILBOXES} to ${MAX_MAILBOXES}.`;

// Labels of letters, digits and inner hyphens, ending in a top level domain.
const DOMAIN_PATTERN =
  /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/;

export const createOrderSchema = z.object({
  domain: z
    .string()
    .trim()
    .toLowerCase()
    .max(253, "Domain is too long.")
    .regex(DOMAIN_PATTERN, "Enter a domain like example.com."),
  // Accepts "google" or "GOOGLE".
  provider: z
    .string()
    .trim()
    .toUpperCase()
    .pipe(z.enum(PROVIDERS, "Choose Google or Microsoft.")),
  mailboxCount: z
    .int(MAILBOX_COUNT_MESSAGE)
    .min(MIN_MAILBOXES, MAILBOX_COUNT_MESSAGE)
    .max(MAX_MAILBOXES, MAILBOX_COUNT_MESSAGE),
  /** The client sends the same key again when it retries a request. */
  idempotencyKey: z.string().trim().min(1).max(255),
});

export function mailboxAddresses(domain: string, count: number): string[] {
  return Array.from(
    { length: count },
    (_, i) => `mailbox${String(i + 1).padStart(2, "0")}@${domain}`,
  );
}
