import { describe, expect, it } from "vitest";

import { ProviderError } from "./mailbox-provider";
import { createProviderRegistry } from "./registry";
import { MockGoogleProvider } from "./google-provider";
import { MockMicrosoftProvider } from "./microsoft-provider";

const instant = { minDelayMs: 0, maxDelayMs: 0 };

describe.each([
  { Provider: MockGoogleProvider, prefix: "google-" },
  { Provider: MockMicrosoftProvider, prefix: "microsoft-" },
])("$Provider.name", ({ Provider, prefix }) => {
  it("returns the same ID when called again for an address", async () => {
    const provider = new Provider({ ...instant, failureRate: 0 });

    const first = await provider.createMailbox("a@example.com");
    const again = await provider.createMailbox("a@example.com");
    const other = await provider.createMailbox("b@example.com");

    expect(first.externalId.startsWith(prefix)).toBe(true);
    expect(again).toEqual(first);
    expect(other).not.toEqual(first);
  });

  it("fails below the failure rate and succeeds from it up", async () => {
    const failing = new Provider({ ...instant, random: () => 0.19 });
    const passing = new Provider({ ...instant, random: () => 0.2 });

    await expect(failing.createMailbox("a@example.com")).rejects.toThrow(
      ProviderError,
    );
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
