import { jwtVerify, SignJWT } from "jose";
import { z } from "zod";

import { type CurrentUser, USER_ROLES } from "../domain/user";

export const SESSION_COOKIE = "session";
export const SESSION_SECONDS = 8 * 60 * 60;

const ALGORITHM = "HS256";
const MIN_SECRET_LENGTH = 32;

const payloadSchema = z.object({
  sub: z.uuid(),
  role: z.enum(USER_ROLES),
});

function secretKey(): Uint8Array {
  const secret = process.env["SESSION_SECRET"];
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `SESSION_SECRET must be at least ${MIN_SECRET_LENGTH} characters.`,
    );
  }
  return new TextEncoder().encode(secret);
}

/** A signed token holding only the user id and role. */
export async function createSessionToken(user: CurrentUser): Promise<string> {
  return new SignJWT({ role: user.role })
    .setProtectedHeader({ alg: ALGORITHM })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_SECONDS}s`)
    .sign(secretKey());
}

/** Returns null for a missing, changed or expired token. */
export async function readSessionToken(
  token: string | undefined,
): Promise<CurrentUser | null> {
  if (!token) {
    return null;
  }
  const key = secretKey();
  try {
    const { payload } = await jwtVerify(token, key, {
      algorithms: [ALGORITHM],
      requiredClaims: ["exp"],
    });
    const { sub, role } = payloadSchema.parse(payload);
    return { id: sub, role };
  } catch {
    return null;
  }
}
