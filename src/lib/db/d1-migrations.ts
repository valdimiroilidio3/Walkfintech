import type { D1BindingLike } from "./d1";
import { SQLITE_SCHEMA } from "./schema";

/**
 * Versioned D1 migrations.
 *
 * Each migration is applied at most once per database and recorded in
 * `schema_migrations`. A migration's statements and its marker are sent in a
 * single `batch()`, which D1 runs as one transaction, so a failed migration
 * never leaves the marker behind.
 */

export interface D1ColumnAddition {
  table: string;
  column: string;
  /** Column definition after the name, e.g. `TEXT NOT NULL DEFAULT 'x'`. */
  definition: string;
}

export interface D1Migration {
  id: string;
  /** DDL/DML statements. Every one must be safe to run on an already-migrated database. */
  statements?: string[];
  /**
   * Columns added only when missing. SQLite has no `ADD COLUMN IF NOT EXISTS`,
   * so the runner checks `PRAGMA table_info` first.
   */
  addColumns?: D1ColumnAddition[];
}

/**
 * Splits the SQLite schema into statements D1 accepts: no PRAGMAs (D1 manages
 * the file format itself) and no empty fragments.
 */
export function splitD1Statements(sql: string): string[] {
  return sql
    .replace(/^\s*PRAGMA[^;]*;\s*$/gim, "")
    .split(";")
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0);
}

export const MIGRATIONS_TABLE = "schema_migrations";

/**
 * Ordered list of migrations. Append only: never edit or reorder an id that
 * may already be recorded in a deployed database.
 */
export const D1_MIGRATIONS: readonly D1Migration[] = [
  {
    id: "0001_initial_schema",
    statements: splitD1Statements(SQLITE_SCHEMA),
  },
  {
    id: "0002_security_events_session_id",
    addColumns: [
      { table: "security_events", column: "session_id", definition: "TEXT" },
      {
        table: "security_events",
        column: "result",
        definition: "TEXT NOT NULL DEFAULT 'success'",
      },
    ],
  },
];

export interface D1MigrationResult {
  /** Ids applied by this call, in order. */
  applied: string[];
  /** Ids already recorded in the database when the call started. */
  skipped: string[];
}

async function existingColumns(
  db: D1BindingLike,
  table: string
): Promise<Set<string>> {
  const info = await db
    .prepare(`PRAGMA table_info(${table})`)
    .all<{ name: string }>();
  return new Set((info.results ?? []).map((row) => String(row.name)));
}

async function missingColumnStatements(
  db: D1BindingLike,
  additions: D1ColumnAddition[]
): Promise<string[]> {
  const columnsByTable = new Map<string, Set<string>>();
  const statements: string[] = [];

  for (const addition of additions) {
    let existing = columnsByTable.get(addition.table);
    if (!existing) {
      existing = await existingColumns(db, addition.table);
      columnsByTable.set(addition.table, existing);
    }
    if (existing.has(addition.column)) continue;
    statements.push(
      `ALTER TABLE ${addition.table} ADD COLUMN ${addition.column} ${addition.definition}`
    );
    existing.add(addition.column);
  }

  return statements;
}

/**
 * Applies every pending migration in order and records it in
 * `schema_migrations`. Safe to call on every cold start and from several
 * isolates at once: statements are idempotent and the marker insert ignores
 * duplicates.
 */
export async function runD1Migrations(
  db: D1BindingLike,
  migrations: readonly D1Migration[] = D1_MIGRATIONS
): Promise<D1MigrationResult> {
  const seen = new Set<string>();
  for (const migration of migrations) {
    if (seen.has(migration.id)) {
      throw new Error(`D1 migration id repetido: ${migration.id}`);
    }
    seen.add(migration.id);
  }

  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS ${MIGRATIONS_TABLE} (
        id TEXT PRIMARY KEY,
        applied_at TEXT NOT NULL
      )`
    )
    .run();

  const recorded = await db
    .prepare(`SELECT id FROM ${MIGRATIONS_TABLE}`)
    .all<{ id: string }>();
  const alreadyApplied = new Set(
    (recorded.results ?? []).map((row) => String(row.id))
  );

  const applied: string[] = [];
  const skipped: string[] = [];

  for (const migration of migrations) {
    if (alreadyApplied.has(migration.id)) {
      skipped.push(migration.id);
      continue;
    }

    const statements = [
      ...(migration.statements ?? []),
      ...(await missingColumnStatements(db, migration.addColumns ?? [])),
    ];
    const prepared = statements.map((statement) => db.prepare(statement));
    prepared.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO ${MIGRATIONS_TABLE} (id, applied_at) VALUES (?, ?)`
        )
        .bind(migration.id, new Date().toISOString())
    );

    if (db.batch) {
      // D1 runs the whole batch as one transaction: DDL and marker together.
      await db.batch(prepared);
    } else {
      for (const statement of prepared) {
        await statement.run();
      }
    }

    applied.push(migration.id);
  }

  return { applied, skipped };
}
