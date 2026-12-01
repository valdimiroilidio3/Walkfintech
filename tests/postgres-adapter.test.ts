import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, afterEach } from "vitest";
import {
  resolvePostgresConnectionString,
  validateDatabaseEnv,
} from "../src/lib/db/postgres";

describe("PostgreSQL Adapter & Environment Validation", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("falls back to sqlite in local development when DATABASE_URL is unset", () => {
    delete process.env.DATABASE_URL;
    delete process.env.POSTGRES_URL;
    delete process.env.SUPABASE_DB_URL;
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;

    const result = validateDatabaseEnv();
    expect(result.valid).toBe(true);
    expect(result.driver).toBe("sqlite");
    expect(result.envVarName).toBeNull();
  });

  it("rejects missing DATABASE_URL in Vercel production", () => {
    delete process.env.DATABASE_URL;
    delete process.env.POSTGRES_URL;
    delete process.env.SUPABASE_DB_URL;
    process.env.VERCEL = "1";
    process.env.VERCEL_ENV = "production";

    const result = validateDatabaseEnv();
    expect(result.valid).toBe(false);
    expect(result.driver).toBe("postgres");
    expect(result.reason).toContain("Missing DATABASE_URL");
  });

  it("validates postgres:// and postgresql:// connection strings without exposing secrets", () => {
    process.env.DATABASE_URL = "postgresql://user:secret@localhost:5432/walk_test";
    const resolved = resolvePostgresConnectionString();
    expect(resolved.envVarName).toBe("DATABASE_URL");

    const validation = validateDatabaseEnv();
    expect(validation.valid).toBe(true);
    expect(validation.driver).toBe("postgres");
    expect(validation.envVarName).toBe("DATABASE_URL");
    expect(JSON.stringify(validation)).not.toContain("secret");
  });

  it("rejects malformed connection URLs", () => {
    process.env.DATABASE_URL = "not-a-valid-url";
    const validation = validateDatabaseEnv();
    expect(validation.valid).toBe(false);
    expect(validation.reason).toContain("Malformed connection URL");
  });

  it("includes versioned idempotent PostgreSQL migration with minor-unit BIGINT and idempotency constraints", () => {
    const migrationPath = path.join(process.cwd(), "db/migrations/001_initial_schema.sql");
    expect(fs.existsSync(migrationPath)).toBe(true);
    const sql = fs.readFileSync(migrationPath, "utf8");
    expect(sql).toContain("CREATE TABLE IF NOT EXISTS schema_migrations");
    expect(sql).toContain("balance_minor BIGINT NOT NULL");
    expect(sql).toContain("amount_minor BIGINT NOT NULL");
    expect(sql).toContain("UNIQUE (user_id, idempotency_key)");
    expect(sql).toContain("ON CONFLICT (version) DO NOTHING");
  });
});
