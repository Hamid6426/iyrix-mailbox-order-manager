import { existsSync } from "node:fs";

import { getDbCredentials } from "../../src/db/env";

/** Same server as development, separate database. */
export function getTestDbCredentials() {
  // Real environment variables win over the file.
  if (existsSync(".env.local")) {
    process.loadEnvFile(".env.local");
  }
  const credentials = getDbCredentials();
  return { ...credentials, database: `${credentials.database}_test` };
}
