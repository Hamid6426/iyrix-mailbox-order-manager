import { SignJWT } from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createSessionToken, readSessionToken } from "@/lib/auth/session";
import type { CurrentUser } from "@/lib/user";

const SECRET = "test-secret-that-is-at-least-32-characters";

const user: CurrentUser = {
  id: "3f0c1c9e-8a5b-4c7e-9d55-2b1a8f6e4d10",
  role: "CUSTOMER",
};

describe("session token", () => {
  beforeEach(() => {
    vi.stubEnv("SESSION_SECRET", SECRET);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it("returns the user it was created for", async () => {
    const token = await createSessionToken(user);

    expect(await readSessionToken(token)).toEqual(user);
  });

  it("rejects a token signed with another secret", async () => {
    const token = await createSessionToken(user);
    vi.stubEnv("SESSION_SECRET", SECRET.toUpperCase());

    expect(await readSessionToken(token)).toBeNull();
  });

  it("rejects a changed payload", async () => {
    const [header, , signature] = (await createSessionToken(user)).split(".");
    const forged = Buffer.from(
      JSON.stringify({ sub: user.id, role: "ADMIN", exp: 9999999999 }),
    ).toString("base64url");

    expect(
      await readSessionToken(`${header}.${forged}.${signature}`),
    ).toBeNull();
  });

  it("rejects an expired token", async () => {
    const token = await createSessionToken(user);
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 9 * 60 * 60 * 1000);

    expect(await readSessionToken(token)).toBeNull();
  });

  it("rejects a token without an expiry", async () => {
    const token = await new SignJWT({ role: "ADMIN" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(user.id)
      .sign(new TextEncoder().encode(SECRET));

    expect(await readSessionToken(token)).toBeNull();
  });

  it.each([undefined, "", "not-a-token"])("rejects %o", async (token) => {
    expect(await readSessionToken(token)).toBeNull();
  });

  it("refuses a short secret", async () => {
    vi.stubEnv("SESSION_SECRET", "short");

    await expect(createSessionToken(user)).rejects.toThrow("SESSION_SECRET");
  });
});
