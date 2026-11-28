import { eq } from "drizzle-orm";

import { users } from "@/db/schema";
import type { Database } from "@/db/types";

export async function findUserByEmail(database: Database, email: string) {
  const [user] = await database
    .select()
    .from(users)
    .where(eq(users.email, email));
  return user;
}
