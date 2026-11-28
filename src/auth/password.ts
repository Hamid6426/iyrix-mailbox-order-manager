import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify<string, Buffer, number, Buffer>(scrypt);

const KEY_LENGTH = 64;
const SALT_LENGTH = 16;

/** Returns `scrypt:<salt>:<key>`, both parts in hex. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  const key = await scryptAsync(password, salt, KEY_LENGTH);
  return `scrypt:${salt.toString("hex")}:${key.toString("hex")}`;
}

export async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<boolean> {
  const [algorithm, salt, key] = storedHash.split(":");
  if (algorithm !== "scrypt" || !salt || !key) {
    return false;
  }
  const expected = Buffer.from(key, "hex");
  if (expected.length !== KEY_LENGTH) {
    return false;
  }
  const actual = await scryptAsync(
    password,
    Buffer.from(salt, "hex"),
    KEY_LENGTH,
  );
  return timingSafeEqual(actual, expected);
}
