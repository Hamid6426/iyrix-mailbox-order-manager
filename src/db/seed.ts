import { sql } from "drizzle-orm";

import { getDb } from "@/db/index";
import { users } from "@/db/schema";
import { hashPassword } from "@/lib/auth/password";

// Demo logins for local use only. They are also listed in README.md.
const SEED_USERS = [
  { email: "admin@example.com", password: "admin-demo-123", role: "ADMIN" },
  { email: "alice@example.com", password: "alice-demo-123", role: "CUSTOMER" },
  { email: "bob@example.com", password: "bob-demo-123", role: "CUSTOMER" },
] as const;

async function seed(): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to seed demo users in production.");
  }

  const rows = await Promise.all(
    SEED_USERS.map(async ({ email, password, role }) => ({
      email,
      role,
      passwordHash: await hashPassword(password),
    })),
  );

  // Safe to run again: existing users are reset to the demo password and role.
  await getDb()
    .insert(users)
    .values(rows)
    .onConflictDoUpdate({
      target: users.email,
      set: {
        passwordHash: sql`excluded.password_hash`,
        role: sql`excluded.role`,
      },
    });

  console.log(`Seeded ${rows.length} users.`);
}

seed()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => getDb().$client.end());
