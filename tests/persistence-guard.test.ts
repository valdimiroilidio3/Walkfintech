import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  accountStoreUsesPostgres,
  assertAccountPersistence,
  getPersistenceStatus,
} from "../src/lib/db/persistence";

const TOUCHED = [
  "DATABASE_URL",
  "POSTGRES_URL",
  "SUPABASE_DB_URL",
  "VERCEL",
  "VERCEL_ENV",
  "WALK_ALLOW_EPHEMERAL_ACCOUNTS",
  "WALK_IDENTITY_STORE",
] as const;

describe("Account persistence guard", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    for (const name of TOUCHED) delete process.env[name];
    process.env.WALK_DB_PATH = ":memory:";
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("reports a persistent store locally and does not block registration", () => {
    const status = getPersistenceStatus();
    expect(status.driver).toBe("sqlite");
    expect(status.productionEphemeral).toBe(false);
    expect(assertAccountPersistence().ok).toBe(true);
  });

  it("blocks account creation on a Vercel production deployment without PostgreSQL", () => {
    process.env.VERCEL = "1";
    process.env.VERCEL_ENV = "production";

    const status = getPersistenceStatus();
    expect(status.driver).toBe("sqlite");
    expect(status.persistent).toBe(false);
    expect(status.productionEphemeral).toBe(true);

    const check = assertAccountPersistence();
    expect(check.ok).toBe(false);
    if (!check.ok) {
      expect(check.message).toMatch(/indisponível/i);
      expect(check.message).toMatch(/Nenhuma conta foi criada/i);
    }
  });

  it("does not block preview deployments outside production", () => {
    process.env.VERCEL = "1";
    process.env.VERCEL_ENV = "preview";
    expect(assertAccountPersistence().ok).toBe(true);
  });

  it("treats a URL alone as configured but not active", () => {
    process.env.VERCEL = "1";
    process.env.VERCEL_ENV = "production";
    process.env.DATABASE_URL = "postgresql://user:pass@localhost:5432/walk_test";

    const status = getPersistenceStatus();
    expect(accountStoreUsesPostgres()).toBe(false);
    expect(status.postgresConfigured).toBe(true);
    expect(status.driver).toBe("sqlite");
    expect(status.productionEphemeral).toBe(true);
    expect(status.persistent).toBe(false);
    expect(status.detail).not.toContain("pass");

    const check = assertAccountPersistence();
    expect(check.ok).toBe(false);
    if (!check.ok) {
      expect(check.message).toMatch(/PostgreSQL configurada/i);
    }
  });

  it("reports PostgreSQL once the identity store actually uses it", () => {
    process.env.VERCEL = "1";
    process.env.VERCEL_ENV = "production";
    process.env.DATABASE_URL = "postgresql://user:pass@localhost:5432/walk_test";
    process.env.WALK_IDENTITY_STORE = "postgres";

    const status = getPersistenceStatus();
    expect(accountStoreUsesPostgres()).toBe(true);
    expect(status.driver).toBe("postgres");
    expect(status.persistent).toBe(true);
    expect(status.productionEphemeral).toBe(false);
    expect(assertAccountPersistence().ok).toBe(true);
  });

  it("ignores the flag when no connection URL exists", () => {
    process.env.VERCEL = "1";
    process.env.VERCEL_ENV = "production";
    process.env.WALK_IDENTITY_STORE = "postgres";

    expect(accountStoreUsesPostgres()).toBe(false);
    expect(getPersistenceStatus().driver).toBe("sqlite");
    expect(assertAccountPersistence().ok).toBe(false);
  });

  it("allows an explicit, temporary opt-out for ephemeral demos", () => {
    process.env.VERCEL = "1";
    process.env.VERCEL_ENV = "production";
    process.env.WALK_ALLOW_EPHEMERAL_ACCOUNTS = "true";
    expect(assertAccountPersistence().ok).toBe(true);
  });
});
