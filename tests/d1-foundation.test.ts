import { describe, expect, it } from "vitest";
import { DatabaseSync } from "node:sqlite";
import {
  DEMO_EMAIL,
  DEMO_PASSWORD,
  DEMO_USER_ID,
  d1FindSessionByTokenHash,
  d1FindUserByEmail,
  d1InsertSession,
  d1ListAccounts,
  d1RevokeSessionByTokenHash,
  d1SchemaStatements,
  ensureD1DemoData,
  ensureD1Schema,
  type D1BindingLike,
  type D1PreparedStatementLike,
} from "../src/lib/db/d1";
import {
  D1_MIGRATIONS,
  runD1Migrations,
  type D1Migration,
} from "../src/lib/db/d1-migrations";
import { verifyPassword } from "../src/lib/security/crypto";

/**
 * Test double for the Cloudflare D1 binding, backed by node:sqlite.
 * Same SQL dialect, same async shape: it exercises the real D1 code paths.
 */
function makeFakeD1(): D1BindingLike & { raw: DatabaseSync } {
  const raw = new DatabaseSync(":memory:");

  class FakeStatement implements D1PreparedStatementLike {
    constructor(
      private readonly sql: string,
      private readonly params: unknown[] = []
    ) {}

    bind(...values: unknown[]): D1PreparedStatementLike {
      return new FakeStatement(this.sql, values);
    }

    async first<T = Record<string, unknown>>(): Promise<T | null> {
      const row = raw.prepare(this.sql).get(...(this.params as never[]));
      return (row as T | undefined) ?? null;
    }

    async all<T = Record<string, unknown>>() {
      const rows = raw.prepare(this.sql).all(...(this.params as never[]));
      return { results: rows as T[], success: true };
    }

    async run() {
      const result =
        /^\s*(select|pragma)/i.test(this.sql)
          ? raw.prepare(this.sql).all(...(this.params as never[]))
          : raw.prepare(this.sql).run(...(this.params as never[]));
      const changes =
        Array.isArray(result) ? result.length : Number(result.changes ?? 0);
      return { success: true, meta: { changes } };
    }

    execute() {
      return this.run();
    }
  }

  return {
    raw,
    prepare(sql: string) {
      return new FakeStatement(sql);
    },
    async batch(statements: D1PreparedStatementLike[]) {
      const out = [];
      for (const statement of statements) {
        out.push(await (statement as FakeStatement).execute());
      }
      return out;
    },
  };
}

describe("D1 foundation", () => {
  it("derives DDL from the SQLite schema without PRAGMAs", async () => {
    const statements = d1SchemaStatements();
    expect(statements.length).toBeGreaterThan(10);
    expect(statements.some((s) => /PRAGMA/i.test(s))).toBe(false);
    expect(statements.some((s) => /CREATE TABLE IF NOT EXISTS users/i.test(s))).toBe(true);
    expect(statements.some((s) => /CREATE TABLE IF NOT EXISTS sessions/i.test(s))).toBe(true);
    expect(statements.some((s) => /CREATE TABLE IF NOT EXISTS accounts/i.test(s))).toBe(true);
  });

  it("creates the schema idempotently", async () => {
    const db = makeFakeD1();
    await ensureD1Schema(db);
    await ensureD1Schema(db);
    const table = await db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'sessions'")
      .first<{ name: string }>();
    expect(table?.name).toBe("sessions");
  });

  it("seeds the demo user once with a valid password hash", async () => {
    const db = makeFakeD1();
    await ensureD1Schema(db);
    await ensureD1DemoData(db);
    await ensureD1DemoData(db);

    const user = await d1FindUserByEmail(db, DEMO_EMAIL);
    expect(user?.id).toBe(DEMO_USER_ID);
    expect(verifyPassword(DEMO_PASSWORD, user!.password_hash)).toBe(true);
    expect(verifyPassword("errada", user!.password_hash)).toBe(false);

    const count = await db
      .prepare("SELECT COUNT(*) AS count FROM users")
      .first<{ count: number }>();
    expect(Number(count?.count)).toBe(1);
  });

  it("stores, finds and revokes sessions", async () => {
    const db = makeFakeD1();
    await ensureD1Schema(db);
    await ensureD1DemoData(db);

    const now = new Date().toISOString();
    await d1InsertSession(db, {
      id: "sess_1",
      user_id: DEMO_USER_ID,
      token_hash: "hash_1",
      device_label: "Chrome · macOS",
      created_at: now,
      last_active_at: now,
      expires_at: new Date(Date.now() + 86_400_000).toISOString(),
    });

    const found = await d1FindSessionByTokenHash(db, "hash_1");
    expect(found?.user_id).toBe(DEMO_USER_ID);
    expect(await d1FindSessionByTokenHash(db, "nope")).toBeNull();

    await d1RevokeSessionByTokenHash(db, "hash_1", now);
    const revoked = await d1FindSessionByTokenHash(db, "hash_1");
    expect(revoked?.revoked_at).toBe(now);
  });

  it("lists the demo accounts with the primary first", async () => {
    const db = makeFakeD1();
    await ensureD1Schema(db);
    await ensureD1DemoData(db);

    const accounts = await d1ListAccounts(db, DEMO_USER_ID);
    expect(accounts).toHaveLength(4);
    expect(accounts[0]).toMatchObject({ currency: "EUR", is_primary: 1 });
    expect(accounts.map((a) => a.currency).sort()).toEqual(["EUR", "GBP", "MZN", "USD"]);
  });
});

describe("D1 migrations", () => {
  it("records every migration once and skips them on the next boot", async () => {
    const db = makeFakeD1();

    const first = await runD1Migrations(db);
    expect(first.applied).toEqual(D1_MIGRATIONS.map((m) => m.id));
    expect(first.skipped).toEqual([]);

    const recorded = await db
      .prepare("SELECT id FROM schema_migrations ORDER BY id")
      .all<{ id: string }>();
    expect((recorded.results ?? []).map((r) => r.id).sort()).toEqual(
      D1_MIGRATIONS.map((m) => m.id).sort()
    );

    const second = await runD1Migrations(db);
    expect(second.applied).toEqual([]);
    expect(second.skipped).toEqual(D1_MIGRATIONS.map((m) => m.id));
  });

  it("does not re-run the initial schema once it is recorded", async () => {
    const db = makeFakeD1();

    // Guard against schema drift: the table dropped below must be one that
    // 0001 actually creates (this test used to name a table that no longer
    // exists, so the DROP itself blew up before asserting anything).
    expect(d1SchemaStatements().join("\n")).toMatch(
      /CREATE TABLE IF NOT EXISTS password_resets/
    );

    await ensureD1Schema(db);

    const created = await db
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'password_resets'"
      )
      .first<{ name: string }>();
    expect(created?.name).toBe("password_resets");

    // If 0001 ran again, dropping a table it creates would be undone only by
    // the IF NOT EXISTS guard; the marker is what proves it is skipped.
    await db.prepare("DROP TABLE password_resets").run();
    const result = await runD1Migrations(db);
    expect(result.applied).toEqual([]);
    expect(result.skipped).toEqual(D1_MIGRATIONS.map((m) => m.id));

    const table = await db
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'password_resets'"
      )
      .first<{ name: string }>();
    expect(table).toBeNull();
  });

  it("applies a newly added migration exactly once", async () => {
    const db = makeFakeD1();
    await runD1Migrations(db);

    const probe: D1Migration = {
      id: "9999_probe_table",
      statements: ["CREATE TABLE probe (id TEXT PRIMARY KEY)"],
    };

    const withProbe = await runD1Migrations(db, [...D1_MIGRATIONS, probe]);
    expect(withProbe.applied).toEqual(["9999_probe_table"]);

    const rerun = await runD1Migrations(db, [...D1_MIGRATIONS, probe]);
    expect(rerun.applied).toEqual([]);

    const table = await db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'probe'")
      .first<{ name: string }>();
    expect(table?.name).toBe("probe");
  });

  it("adds missing columns of a legacy security_events table", async () => {
    const db = makeFakeD1();
    await db
      .prepare(
        `CREATE TABLE security_events (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          event_type TEXT NOT NULL,
          severity TEXT NOT NULL,
          summary TEXT NOT NULL,
          ip_address TEXT NOT NULL,
          user_agent TEXT NOT NULL,
          created_at TEXT NOT NULL
        )`
      )
      .run();

    const result = await runD1Migrations(db);
    expect(result.applied).toContain("0002_security_events_session_id");

    const info = await db
      .prepare("PRAGMA table_info(security_events)")
      .all<{ name: string }>();
    const columns = (info.results ?? []).map((row) => row.name);
    expect(columns).toContain("session_id");
    expect(columns).toContain("result");

    // Re-running is a no-op even though the columns were added outside 0001.
    expect((await runD1Migrations(db)).applied).toEqual([]);
  });

  it("rejects duplicate migration ids", async () => {
    const db = makeFakeD1();
    const duplicate: D1Migration[] = [
      { id: "0001_dup", statements: ["CREATE TABLE dup_a (id TEXT)"] },
      { id: "0001_dup", statements: ["CREATE TABLE dup_b (id TEXT)"] },
    ];
    await expect(runD1Migrations(db, duplicate)).rejects.toThrow(/repetido/);
  });
});
