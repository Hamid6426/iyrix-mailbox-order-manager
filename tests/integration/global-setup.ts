import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client, escapeIdentifier, Pool } from "pg";

import { getDbCredentials } from "@/db/env";
import { getTestDbCredentials } from "#/integration/test-database";

/** Creates the test database if needed and applies the real migrations. */
export default async function setup(): Promise<void> {
  const test = getTestDbCredentials();

  const admin = new Client(getDbCredentials());
  await admin.connect();
  try {
    const { rowCount } = await admin.query(
      "select 1 from pg_database where datname = $1",
      [test.database],
    );
    if (!rowCount) {
      await admin.query(`create database ${escapeIdentifier(test.database)}`);
    }
  } finally {
    await admin.end();
  }

  const pool = new Pool(test);
  try {
    await migrate(drizzle({ client: pool }), { migrationsFolder: "drizzle" });
  } finally {
    await pool.end();
  }
}
