import { AttemptLimiter } from "../auth/attempt-limiter";
import { hashPassword, verifyPassword } from "../auth/password";
import { findUserByEmail } from "../db/repositories/user-repository";
import type { Database } from "../db/types";
import {
  InvalidCredentialsError,
  TooManyAttemptsError,
} from "../domain/errors";
import { loginSchema } from "../domain/login";
import type { CurrentUser } from "../domain/user";

// 5 tries per email in 15 minutes. A correct password clears the count.
const loginLimiter = new AttemptLimiter({
  maxAttempts: 5,
  windowMs: 15 * 60 * 1000,
  maxKeys: 10_000,
});

// Checked when the email is unknown, so both failures take about as long.
let decoyHash: Promise<string> | undefined;

/**
 * @throws ZodError when the input is invalid.
 * @throws InvalidCredentialsError when the email or password is wrong.
 * @throws TooManyAttemptsError when this email has failed too often.
 */
export async function authenticate(
  database: Database,
  rawInput: unknown,
): Promise<CurrentUser> {
  const { email, password } = loginSchema.parse(rawInput);

  // Applies to unknown emails too, so it does not reveal which ones exist.
  const attempt = loginLimiter.take(email);
  if (!attempt.allowed) {
    throw new TooManyAttemptsError(attempt.retryAfterSeconds);
  }

  const user = await findUserByEmail(database, email);

  decoyHash ??= hashPassword("decoy");
  const matches = await verifyPassword(
    password,
    user?.passwordHash ?? (await decoyHash),
  );

  if (!user || !matches) {
    throw new InvalidCredentialsError();
  }
  loginLimiter.reset(email);
  return { id: user.id, role: user.role };
}
