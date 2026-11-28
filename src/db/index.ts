import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { getDbCredentials } from "./env";

// Reuse one pool across hot reloads in development.
const globalForDb = globalThis as typeof globalThis & { dbPool?: Pool };

const pool = globalForDb.dbPool ?? new Pool(getDbCredentials());

if (process.env.NODE_ENV !== "production") {
  globalForDb.dbPool = pool;
}

export const db = drizzle({ client: pool });
