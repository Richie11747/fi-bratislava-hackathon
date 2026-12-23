import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { isDemoMode, serverEnv } from "@/lib/env";
import { createDemoDb } from "@/lib/demo/db";
import * as schema from "./schema";

/**
 * Server-side DB client. It connects as the Postgres owner and BYPASSES RLS,
 * so every query must be preceded by an explicit guard from `@/lib/auth/session`.
 * Browser code never touches this; it uses the Supabase client, where RLS applies.
 */
type Db = ReturnType<typeof drizzle<typeof schema>>;

const globalForDb = globalThis as unknown as { __db?: Db };

export function db(): Db {
  if (!globalForDb.__db) {
    if (isDemoMode()) {
      // Same query API at runtime (Drizzle pg-core); only the driver differs.
      globalForDb.__db = createDemoDb() as unknown as Db;
    } else {
      // prepare: false is required for the Supabase transaction pooler (port 6543)
      const client = postgres(serverEnv().DATABASE_URL, { prepare: false, max: 5 });
      globalForDb.__db = drizzle(client, { schema });
    }
  }
  return globalForDb.__db;
}

export { schema };
