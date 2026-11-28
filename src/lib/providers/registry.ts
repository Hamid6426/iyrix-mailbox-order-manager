import { createMockGoogleProvider } from "@/lib/providers/google-provider";
import type { ProviderRegistry } from "@/lib/providers/mailbox-provider";
import { createMockMicrosoftProvider } from "@/lib/providers/microsoft-provider";

/** The one place to swap a mock for a real provider. */
export function createProviderRegistry(): ProviderRegistry {
  return {
    GOOGLE: createMockGoogleProvider(),
    MICROSOFT: createMockMicrosoftProvider(),
  };
}
