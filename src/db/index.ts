import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { getDbCredentials } from "@/db/env";

function createDb() {
  return drizzle({ client: new Pool(getDbCredentials()) });
}

// Kept on globalThis so hot reloads in development reuse one pool.
const globalForDb = globalThis as typeof globalThis & {
  database?: ReturnType<typeof createDb>;
};

/**
 * Connects on first use, because `next build` imports this module
 * without any database settings.
 */
export function getDb() {
  globalForDb.database ??= createDb();
  return globalForDb.database;
}
