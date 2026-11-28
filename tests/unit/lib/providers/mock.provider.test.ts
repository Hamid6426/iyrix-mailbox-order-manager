import { describe, expect, it } from "vitest";

import { createMockGoogleProvider } from "@/lib/providers/google.provider";
import { isProviderError } from "@/lib/providers/mailbox.provider";
import { createMockMicrosoftProvider } from "@/lib/providers/microsoft.provider";
import { createProviderRegistry } from "@/lib/providers/provider.registry";

const instant = { minDelayMs: 0, maxDelayMs: 0 };

describe.each([
  {
    name: "createMockGoogleProvider",
    createProvider: createMockGoogleProvider,
    prefix: "google-",
  },
  {
    name: "createMockMicrosoftProvider",
    createProvider: createMockMicrosoftProvider,
    prefix: "microsoft-",
  },
])("$name", ({ createProvider, prefix }) => {
  it("returns the same ID when called again for an address", async () => {
    const provider = createProvider({ ...instant, failureRate: 0 });

    const first = await provider.createMailbox("a@example.com");
    const again = await provider.createMailbox("a@example.com");
    const other = await provider.createMailbox("b@example.com");

    expect(first.externalId.startsWith(prefix)).toBe(true);
    expect(again).toEqual(first);
    expect(other).not.toEqual(first);
  });

  it("fails below the failure rate and succeeds from it up", async () => {
    const failing = createProvider({ ...instant, random: () => 0.19 });
    const passing = createProvider({ ...instant, random: () => 0.2 });

    const error = await failing
      .createMailbox("a@example.com")
      .catch((err: unknown) => err);
    expect(isProviderError(error)).toBe(true);
    await expect(passing.createMailbox("a@example.com")).resolves.toBeDefined();
  });
});

describe("createProviderRegistry", () => {
  it("has a provider for each name", () => {
    const registry = createProviderRegistry();

    expect(registry.GOOGLE.name).toBe("GOOGLE");
    expect(registry.MICROSOFT.name).toBe("MICROSOFT");
  });
});
