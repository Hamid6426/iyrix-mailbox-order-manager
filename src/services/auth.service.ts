import type { Database } from "@/db/types";
import { createAttemptLimiter } from "@/lib/auth/attempt-limiter";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { invalidCredentialsError, tooManyAttemptsError } from "@/lib/errors";
import type { CurrentUser } from "@/lib/user";
import { findUserByEmail } from "@/repositories/user.repository";
import { loginSchema } from "@/schemas/login.schema";

// 5 tries per email in 15 minutes. A correct password clears the count.
const loginLimiter = createAttemptLimiter({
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
    throw tooManyAttemptsError(attempt.retryAfterSeconds);
  }

  const user = await findUserByEmail(database, email);

  decoyHash ??= hashPassword("decoy");
  const matches = await verifyPassword(
    password,
    user?.passwordHash ?? (await decoyHash),
  );

  if (!user || !matches) {
    throw invalidCredentialsError();
  }
  loginLimiter.reset(email);
  return { id: user.id, role: user.role };
}
