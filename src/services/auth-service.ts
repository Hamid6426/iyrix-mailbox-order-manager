import { hashPassword, verifyPassword } from "../auth/password";
import { findUserByEmail } from "../db/repositories/user-repository";
import type { Database } from "../db/types";
import { InvalidCredentialsError } from "../domain/errors";
import { loginSchema } from "../domain/login";
import type { CurrentUser } from "../domain/user";

// Checked when the email is unknown, so both failures take about as long.
let decoyHash: Promise<string> | undefined;

/**
 * @throws ZodError when the input is invalid.
 * @throws InvalidCredentialsError when the email or password is wrong.
 */
export async function authenticate(
  database: Database,
  rawInput: unknown,
): Promise<CurrentUser> {
  const { email, password } = loginSchema.parse(rawInput);
  const user = await findUserByEmail(database, email);

  decoyHash ??= hashPassword("decoy");
  const matches = await verifyPassword(
    password,
    user?.passwordHash ?? (await decoyHash),
  );

  if (!user || !matches) {
    throw new InvalidCredentialsError();
  }
  return { id: user.id, role: user.role };
}
