function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing environment variable: ${name}`);
  }
  return value;
}

/** Connection settings shared by the app and drizzle-kit. */
export function getDbCredentials() {
  return {
    host: required("POSTGRES_HOST"),
    port: Number(required("POSTGRES_PORT")),
    user: required("POSTGRES_USER"),
    password: required("POSTGRES_PASSWORD"),
    database: required("POSTGRES_DB"),
  };
}
