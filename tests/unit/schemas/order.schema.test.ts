import { describe, expect, it } from "vitest";

import { createOrderSchema, mailboxAddresses } from "@/schemas/order.schema";

const valid = {
  domain: "example.com",
  provider: "google",
  mailboxCount: 3,
  idempotencyKey: "key-1",
};

describe("createOrderSchema", () => {
  it("normalises the domain and provider", () => {
    expect(
      createOrderSchema.parse({
        ...valid,
        domain: "  Mail.Example.COM ",
        provider: "microsoft",
      }),
    ).toMatchObject({ domain: "mail.example.com", provider: "MICROSOFT" });
  });

  it.each([1, 50])("accepts %i mailboxes", (mailboxCount) => {
    expect(
      createOrderSchema.safeParse({ ...valid, mailboxCount }).success,
    ).toBe(true);
  });

  it.each([
    { mailboxCount: 0 },
    { mailboxCount: 51 },
    { mailboxCount: 1.5 },
    { mailboxCount: "3" },
    { provider: "yahoo" },
    { domain: "localhost" },
    { domain: "-bad.com" },
    { domain: "a..com" },
    { domain: "user@example.com" },
    { domain: "https://example.com" },
    { idempotencyKey: "   " },
    { idempotencyKey: "k".repeat(256) },
  ])("rejects %o", (change) => {
    expect(createOrderSchema.safeParse({ ...valid, ...change }).success).toBe(
      false,
    );
  });
});

describe("mailboxAddresses", () => {
  it("numbers the addresses from 01", () => {
    expect(mailboxAddresses("example.com", 2)).toEqual([
      "mailbox01@example.com",
      "mailbox02@example.com",
    ]);
  });
});
