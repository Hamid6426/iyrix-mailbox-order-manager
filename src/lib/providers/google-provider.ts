import type { MailboxProvider } from "@/lib/providers/mailbox-provider";
import {
  createMockMailboxProvider,
  type MockOptions,
} from "@/lib/providers/mock-provider";

export function createMockGoogleProvider(
  options?: Partial<MockOptions>,
): MailboxProvider {
  return createMockMailboxProvider(
    {
      name: "GOOGLE",
      idPrefix: "google",
      failureMessage: "Google Workspace is temporarily unavailable.",
    },
    options,
  );
}
