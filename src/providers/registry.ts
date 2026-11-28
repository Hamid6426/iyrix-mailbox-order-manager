import { MockGoogleProvider } from "./google-provider";
import type { ProviderRegistry } from "./mailbox-provider";
import { MockMicrosoftProvider } from "./microsoft-provider";

/** The one place to swap a mock for a real provider. */
export function createProviderRegistry(): ProviderRegistry {
  return {
    GOOGLE: new MockGoogleProvider(),
    MICROSOFT: new MockMicrosoftProvider(),
  };
}
