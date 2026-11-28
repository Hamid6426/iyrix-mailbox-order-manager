import { loadEnvConfig } from "@next/env";
import { defineConfig } from "drizzle-kit";

import { getDbCredentials } from "./src/db/env";

// Load .env files the same way Next.js does. Real environment variables win.
// drizzle-kit preloads .env (production) on its own, so the db:* scripts turn
// that off with DOTENV_CONFIG_PATH. Always run drizzle-kit through them.
loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { ...getDbCredentials(), ssl: false },
  verbose: true,
});
