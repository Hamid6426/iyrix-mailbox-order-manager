import { eq } from "drizzle-orm";

import { users } from "../schema";
import type { Database } from "../types";

export async function findUserByEmail(database: Database, email: string) {
  const [user] = await database
    .select()
    .from(users)
    .where(eq(users.email, email));
  return user;
}
