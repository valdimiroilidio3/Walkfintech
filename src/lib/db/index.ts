import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { SQLITE_SCHEMA } from "./schema";
import { buildSyntheticRateMatrix } from "../fx-engine";

export interface SqlStatement {
  get(...params: unknown[]): Record<string, unknown> | undefined;
  all(...params: unknown[]): Array<Record<string, unknown>>;
  run(...params: unknown[]): { changes: number | bigint; lastInsertRowid: number | bigint };
}

export interface SqlDatabase {
  exec(sql: string): void;
  prepare(sql: string): SqlStatement;
  close(): void;
}

const requireNode = createRequire(import.meta.url);

function openDatabaseSync(dbPath: string): SqlDatabase {
  const mod = requireNode("node:sqlite") as {
    DatabaseSync: new (filename: string) => SqlDatabase;
  };
  return new mod.DatabaseSync(dbPath);
}

const globalForDb = globalThis as unknown as {
  __walkDb?: SqlDatabase;
  __walkDbPath?: string;
  __walkSeeded?: boolean;
};

export function resolveDbPath(): string {
  const configured = process.env.WALK_DB_PATH?.trim();
  if (configured === ":memory:") return ":memory:";
  if (configured) {
    return path.isAbsolute(configured)
      ? configured
      : path.join(process.cwd(), configured);
  }
  if (process.env.VERCEL === "1" || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join("/tmp", "walk.db");
  }
  return path.join(process.cwd(), ".data/walk.db");
}

export function seedExchangeRatesIfNeeded(db: SqlDatabase): void {
  const row = db
    .prepare("SELECT COUNT(*) as count FROM exchange_rates")
    .get() as { count: number } | undefined;
  if (row && Number(row.count) > 0) return;

  const nowIso = new Date().toISOString();
  const rates = buildSyntheticRateMatrix(nowIso);
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO exchange_rates (
      base_currency, quote_currency, market_rate_scaled,
      walk_spread_bps, fee_bps, min_fee_minor,
      provider_name, is_synthetic, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const r of rates) {
    stmt.run(
      r.baseCurrency,
      r.quoteCurrency,
      r.marketRateScaled,
      r.walkSpreadBps,
      r.feeBps,
      r.minFeeMinor,
      r.providerName,
      r.isSynthetic ? 1 : 0,
      r.updatedAt
    );
  }
}

function ensureUserColumnsMigration(db: SqlDatabase): void {
  const columns = db.prepare("PRAGMA table_info(users)").all();
  const existing = new Set(columns.map((c) => String(c.name)));

  const additions: Array<[string, string]> = [
    ["avatar_url", "TEXT"],
    ["preferred_language", "TEXT NOT NULL DEFAULT 'pt-PT'"],
    ["timezone", "TEXT NOT NULL DEFAULT 'Europe/Lisbon'"],
    ["notify_transactions", "INTEGER NOT NULL DEFAULT 1"],
    ["notify_security", "INTEGER NOT NULL DEFAULT 1"],
    ["notify_fx_alerts", "INTEGER NOT NULL DEFAULT 0"],
    ["compact_mode", "INTEGER NOT NULL DEFAULT 0"],
    ["closed_at", "TEXT"],
  ];

  for (const [col, def] of additions) {
    if (!existing.has(col)) {
      db.exec(`ALTER TABLE users ADD COLUMN ${col} ${def}`);
    }
  }
}

export function getDb(): SqlDatabase {
  const targetPath = resolveDbPath();
  if (globalForDb.__walkDb && globalForDb.__walkDbPath === targetPath) {
    return globalForDb.__walkDb;
  }

  if (globalForDb.__walkDb) {
    try {
      globalForDb.__walkDb.close();
    } catch {
      // ignore close errors when switching test DB path
    }
  }

  if (targetPath !== ":memory:") {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }

  const db = openDatabaseSync(targetPath);
  db.exec(SQLITE_SCHEMA);
  ensureUserColumnsMigration(db);
  seedExchangeRatesIfNeeded(db);

  globalForDb.__walkDb = db;
  globalForDb.__walkDbPath = targetPath;
  return db;
}

/**
 * Executes a callback inside an atomic SQLite IMMEDIATE transaction.
 * Guarantees rollbacks on any thrown error — essential for double-entry ledger writes.
 */
export function runInTransaction<T>(fn: (db: SqlDatabase) => T): T {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn(db);
    db.exec("COMMIT");
    return result;
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // already rolled back
    }
    throw err;
  }
}

export function resetDbConnectionForTests(): void {
  if (globalForDb.__walkDb) {
    try {
      globalForDb.__walkDb.close();
    } catch {
      // ignore
    }
  }
  globalForDb.__walkDb = undefined;
  globalForDb.__walkDbPath = undefined;
  globalForDb.__walkSeeded = false;
}
