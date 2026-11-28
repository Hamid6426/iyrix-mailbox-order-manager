import { existsSync } from "node:fs";

import { getDbCredentials } from "@/db/env";

/** Same server as development, separate database. */
export function getTestDbCredentials() {
  // Real environment variables win over the file.
  if (existsSync(".env")) {
    process.loadEnvFile(".env");
  }
  const credentials = getDbCredentials();
  return { ...credentials, database: `${credentials.database}_test` };
}
