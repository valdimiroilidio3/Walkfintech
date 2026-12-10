
import path from "node:path";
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

function openDatabaseSync(dbPath: string): SqlDatabase {
  const mod = process.getBuiltinModule("node:sqlite") as {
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
      : path.join(/*turbopackIgnore: true*/ process.cwd(), configured);
  }
  if (process.env.VERCEL === "1" || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join("/tmp", "walk.db");
  }
  return path.join(process.cwd(), ".data/walk.db");
}

type NodeFsModule = typeof import("node:fs");

/**
 * workerd does not implement node:fs, so a static import breaks every Worker
 * bundle that reaches this module — including the D1 paths, which never touch
 * the local SQLite file. Resolve it only when the file database is opened.
 */
function getNodeFs(): NodeFsModule {
  const mod = (
    process as unknown as { getBuiltinModule?: (id: string) => unknown }
  ).getBuiltinModule?.("node:fs") as NodeFsModule | undefined;
  if (!mod) throw new Error("node:fs indisponível neste runtime.");
  return mod;
}

function toWritableDataPath(targetPath: string): string {
  if (targetPath === ":memory:") return targetPath;
  const fs = getNodeFs();
  const dir = path.dirname(targetPath);
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.accessSync(dir, fs.constants.W_OK);
    return targetPath;
  } catch {
    // Read-only filesystems (serverless or /bundle-style containers) only allow /tmp.
    if (targetPath.startsWith("/tmp/")) return targetPath;
    const fallback = path.join("/tmp", path.basename(targetPath));
    try {
      fs.mkdirSync(path.dirname(fallback), { recursive: true });
    } catch {
      // let sqlite report the failure below
    }
    return fallback;
  }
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

function ensureCardColumnsMigration(db: SqlDatabase): void {
  const tableRow = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'cards'")
    .get() as { sql?: string } | undefined;

  const columns = db.prepare("PRAGMA table_info(cards)").all();
  const existing = new Set(columns.map((c) => String(c.name)));

  // If the legacy table only allows ('virtual', 'physical') in CHECK(kind ...),
  // rebuild the cards table non-destructively so 'disposable' is supported.
  const needsKindCheckUpgrade =
    Boolean(tableRow?.sql) && !String(tableRow?.sql).includes("'disposable'");

  if (needsKindCheckUpgrade) {
    db.exec("PRAGMA foreign_keys = OFF");
    db.exec("BEGIN IMMEDIATE");
    try {
      db.exec(`
        CREATE TABLE cards_migrated (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
          label TEXT NOT NULL,
          holder_name TEXT NOT NULL,
          tier TEXT NOT NULL,
          kind TEXT NOT NULL CHECK(kind IN ('virtual', 'physical', 'disposable')),
          network TEXT NOT NULL DEFAULT 'visa',
          card_function TEXT NOT NULL DEFAULT 'debit',
          plan_tier TEXT NOT NULL DEFAULT 'standard',
          color_preset TEXT NOT NULL DEFAULT 'classic_forest',
          custom_text TEXT,
          custom_icon TEXT,
          custom_icon_position TEXT NOT NULL DEFAULT 'top-right',
          custom_image_data TEXT,
          custom_image_opacity INTEGER NOT NULL DEFAULT 85,
          disposable_uses_count INTEGER NOT NULL DEFAULT 0,
          issuance_fee_paid_minor INTEGER NOT NULL DEFAULT 0,
          issuance_tx_id TEXT,
          status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'frozen', 'cancelled')),
          last4 TEXT NOT NULL,
          expiry_display TEXT NOT NULL,
          material TEXT NOT NULL,
          accent TEXT NOT NULL,
          monthly_limit_minor INTEGER NOT NULL,
          daily_limit_minor INTEGER NOT NULL,
          online_payments_enabled INTEGER NOT NULL DEFAULT 1,
          international_enabled INTEGER NOT NULL DEFAULT 1,
          contactless_enabled INTEGER NOT NULL DEFAULT 1,
          atm_enabled INTEGER NOT NULL DEFAULT 1,
          order_status TEXT,
          shipping_city TEXT,
          created_at TEXT NOT NULL
        );
      `);
      db.exec(`
        INSERT INTO cards_migrated (
          id, user_id, account_id, label, holder_name, tier, kind,
          network, card_function, plan_tier, color_preset,
          custom_text, custom_icon, custom_icon_position,
          custom_image_data, custom_image_opacity,
          disposable_uses_count, issuance_fee_paid_minor, issuance_tx_id,
          status, last4, expiry_display, material, accent,
          monthly_limit_minor, daily_limit_minor,
          online_payments_enabled, international_enabled, contactless_enabled, atm_enabled,
          order_status, shipping_city, created_at
        )
        SELECT
          id, user_id, account_id, label, holder_name, tier, kind,
          ${existing.has("network") ? "network" : "'visa'"},
          ${existing.has("card_function") ? "card_function" : "'debit'"},
          ${existing.has("plan_tier") ? "plan_tier" : "'standard'"},
          ${existing.has("color_preset") ? "color_preset" : "'classic_forest'"},
          ${existing.has("custom_text") ? "custom_text" : "NULL"},
          ${existing.has("custom_icon") ? "custom_icon" : "NULL"},
          ${existing.has("custom_icon_position") ? "custom_icon_position" : "'top-right'"},
          ${existing.has("custom_image_data") ? "custom_image_data" : "NULL"},
          ${existing.has("custom_image_opacity") ? "custom_image_opacity" : "85"},
          ${existing.has("disposable_uses_count") ? "disposable_uses_count" : "0"},
          ${existing.has("issuance_fee_paid_minor") ? "issuance_fee_paid_minor" : "0"},
          ${existing.has("issuance_tx_id") ? "issuance_tx_id" : "NULL"},
          status, last4, expiry_display, material, accent,
          monthly_limit_minor, daily_limit_minor,
          online_payments_enabled, international_enabled, contactless_enabled, atm_enabled,
          order_status, shipping_city, created_at
        FROM cards;
      `);
      db.exec("DROP TABLE cards");
      db.exec("ALTER TABLE cards_migrated RENAME TO cards");
      db.exec("CREATE INDEX IF NOT EXISTS idx_cards_user ON cards(user_id)");
      db.exec("COMMIT");
    } catch (err) {
      try {
        db.exec("ROLLBACK");
      } catch {
        // already rolled back
      }
      throw err;
    } finally {
      db.exec("PRAGMA foreign_keys = ON");
    }
    return;
  }

  const additions: Array<[string, string]> = [
    ["network", "TEXT NOT NULL DEFAULT 'visa'"],
    ["card_function", "TEXT NOT NULL DEFAULT 'debit'"],
    ["plan_tier", "TEXT NOT NULL DEFAULT 'standard'"],
    ["color_preset", "TEXT NOT NULL DEFAULT 'classic_forest'"],
    ["custom_text", "TEXT"],
    ["custom_icon", "TEXT"],
    ["custom_icon_position", "TEXT NOT NULL DEFAULT 'top-right'"],
    ["custom_image_data", "TEXT"],
    ["custom_image_opacity", "INTEGER NOT NULL DEFAULT 85"],
    ["studio_design_json", "TEXT"],
    ["studio_draft_json", "TEXT"],
    ["design_status", "TEXT NOT NULL DEFAULT 'default'"],
    ["design_updated_at", "TEXT"],
    ["disposable_uses_count", "INTEGER NOT NULL DEFAULT 0"],
    ["issuance_fee_paid_minor", "INTEGER NOT NULL DEFAULT 0"],
    ["issuance_tx_id", "TEXT"],
  ];

  for (const [col, def] of additions) {
    if (!existing.has(col)) {
      db.exec(`ALTER TABLE cards ADD COLUMN ${col} ${def}`);
    }
  }
}

function ensureSecurityEventColumnsMigration(db: SqlDatabase): void {
  const existing = new Set(
    db
      .prepare("PRAGMA table_info(security_events)")
      .all()
      .map((r) => String(r.name))
  );
  const additions: Array<[string, string]> = [
    ["session_id", "TEXT"],
    ["result", "TEXT NOT NULL DEFAULT 'success'"],
  ];
  for (const [col, def] of additions) {
    if (!existing.has(col)) {
      db.exec(`ALTER TABLE security_events ADD COLUMN ${col} ${def}`);
    }
  }
}

export function getDb(): SqlDatabase {
  const targetPath = toWritableDataPath(resolveDbPath());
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

  const db = openDatabaseSync(targetPath);
  db.exec(SQLITE_SCHEMA);
  ensureUserColumnsMigration(db);
  ensureCardColumnsMigration(db);
  ensureSecurityEventColumnsMigration(db);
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
