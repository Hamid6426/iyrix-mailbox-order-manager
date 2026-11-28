import { defineConfig } from "drizzle-kit";

import { getDbCredentials } from "./src/db/env";

// drizzle-kit loads .env itself. Real environment variables win.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { ...getDbCredentials(), ssl: false },
  verbose: true,
});
