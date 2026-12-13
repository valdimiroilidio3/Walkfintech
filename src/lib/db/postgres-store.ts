import { resolvePostgresConnectionString } from "./postgres";

/**
 * The PostgreSQL store is active whenever a PostgreSQL connection is configured.
 * It intentionally does not read from SQLite as a fallback. WALK_MODE=demo
 * keeps the demo finance flows synthetic; it does not change the persistence
 * driver.
 */
export function postgresStoreIsActive(): boolean {
  return Boolean(resolvePostgresConnectionString().url);
}
