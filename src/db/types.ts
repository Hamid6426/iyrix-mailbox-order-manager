import type { getDb } from "./index";

export type Database = Omit<ReturnType<typeof getDb>, "$client">;

export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
