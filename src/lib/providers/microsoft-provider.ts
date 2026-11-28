import type { MailboxProvider } from "@/lib/providers/mailbox-provider";
import {
  createMockMailboxProvider,
  type MockOptions,
} from "@/lib/providers/mock-provider";

export function createMockMicrosoftProvider(
  options?: Partial<MockOptions>,
): MailboxProvider {
  return createMockMailboxProvider(
    {
      name: "MICROSOFT",
      idPrefix: "microsoft",
      failureMessage: "Microsoft 365 is temporarily unavailable.",
    },
    options,
  );
}
