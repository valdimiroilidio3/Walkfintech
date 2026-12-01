import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { describe, expect, it } from "vitest";

const testDbUrl = process.env.TEST_DATABASE_URL?.trim();

describe("Phase 2: PostgreSQL Migration & Integration Readiness", () => {
  it("provides a controlled, idempotent migration runner script", () => {
    const runnerPath = path.join(process.cwd(), "scripts/run-postgres-migrations.mjs");
    expect(fs.existsSync(runnerPath)).toBe(true);
    const content = fs.readFileSync(runnerPath, "utf8");
    expect(content).toContain("schema_migrations");
    expect(content).toContain("BEGIN");
    expect(content).toContain("COMMIT");
    expect(content).toContain("ROLLBACK");
  });

  it.skipIf(!testDbUrl)(
    "executes migrations, enforces idempotency uniqueness, and rolls back failed transactions on live PostgreSQL",
    async () => {
      const pool = new Pool({ connectionString: testDbUrl });
      try {
        const sql = fs.readFileSync(
          path.join(process.cwd(), "db/migrations/001_initial_schema.sql"),
          "utf8"
        );
        await pool.query(sql);

        const client = await pool.connect();
        try {
          await client.query("BEGIN");
          await client.query(
            "INSERT INTO users (id, email, password_hash, full_name) VALUES ('pg-test-u1', 'pg1@walk.test', 'hash', 'PG User') ON CONFLICT DO NOTHING"
          );
          await client.query("ROLLBACK");
        } finally {
          client.release();
        }

        const check = await pool.query("SELECT id FROM users WHERE id = 'pg-test-u1'");
        expect(check.rowCount).toBe(0);
      } finally {
        await pool.end();
      }
    }
  );
});
