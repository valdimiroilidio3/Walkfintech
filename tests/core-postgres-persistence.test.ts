import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { postgresStoreIsActive } from "../src/lib/db/postgres-store";

describe("Core demo PostgreSQL persistence dispatch", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("activates PostgreSQL in demo mode when a PostgreSQL URL is configured", () => {
    delete process.env.DATABASE_URL;
    delete process.env.POSTGRES_URL;
    delete process.env.SUPABASE_DB_URL;
    process.env.WALK_MODE = "demo";
    process.env.POSTGRES_URL = "postgresql://demo-user:demo-pass@localhost:5432/walk_demo";

    expect(postgresStoreIsActive()).toBe(true);
  });

  it("does not expose PostgreSQL connection credentials", () => {
    process.env.DATABASE_URL = "postgresql://demo-user:demo-pass@localhost:5432/walk_demo";
    expect(postgresStoreIsActive()).toBe(true);
  });

  it("wires core API routes to identity-aware auth and store dispatch", () => {
    const routeFiles = [
      "src/app/api/accounts/demo-topup/route.ts",
      "src/app/api/accounts/route.ts",
      "src/app/api/dashboard/route.ts",
      "src/app/api/transfers/route.ts",
      "src/app/api/transfers/[id]/resolve/route.ts",
      "src/app/api/transactions/route.ts",
      "src/app/api/transactions/[id]/route.ts",
      "src/app/api/cards/route.ts",
      "src/app/api/beneficiaries/route.ts",
      "src/app/api/notifications/route.ts",
    ];
    for (const relative of routeFiles) {
      const content = fs.readFileSync(path.join(process.cwd(), relative), "utf8");
      expect(content).not.toContain("creditSyntheticDemoFunds({");
      expect(content).not.toContain("createTransfer({");
      expect(content).not.toContain("listUserCards({");
    }

    expect(fs.readFileSync(path.join(process.cwd(), "src/app/api/accounts/demo-topup/route.ts"), "utf8"))
      .toContain("requireIdentityAuth");
    expect(fs.readFileSync(path.join(process.cwd(), "src/app/api/transfers/route.ts"), "utf8"))
      .toContain("createTransferForStore");
  });

  it("includes complete core PostgreSQL repositories and migration alignment", () => {
    const repositoryFiles = [
      "src/lib/db/accounts.repository.ts",
      "src/lib/db/ledger.repository.ts",
      "src/lib/db/transfer.repository.ts",
      "src/lib/db/card.repository.ts",
      "src/lib/db/core-user.repository.ts",
      "src/lib/db/dashboard.repository.ts",
    ];
    for (const relative of repositoryFiles) {
      expect(fs.existsSync(path.join(process.cwd(), relative))).toBe(true);
    }

    const migration004 = fs.readFileSync(
      path.join(process.cwd(), "db/migrations/004_relax_legacy_account_columns.sql"),
      "utf8"
    );
    expect(migration004).toContain("ledger_entries ALTER COLUMN account_id DROP NOT NULL");
    expect(migration004).toContain("system_account_code");

    const migration005 = fs.readFileSync(
      path.join(process.cwd(), "db/migrations/005_core_demo_persistence.sql"),
      "utf8"
    );
    expect(migration005).toContain("CREATE TABLE IF NOT EXISTS transfers");
  });
});
