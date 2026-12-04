import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getDb } from "../src/lib/db";
import { identityStoreIsPostgres, pgFindUserByIdentifier } from "../src/lib/db/identity.repository";
import { queryPostgres } from "../src/lib/db/postgres";
import { getAccountsForUser } from "../src/lib/services/accounts.service";
import {
  authenticateIdentity,
  listIdentitySessions,
  registerIdentity,
  revokeIdentityOtherSessions,
  revokeIdentitySession,
  sessionIdentity,
  verifyIdentityEmailOtp,
} from "../src/lib/services/identity.service";

/**
 * Runs only with WALK_IDENTITY_STORE=postgres and a reachable PostgreSQL URL.
 * Skipped otherwise, so the default suite stays hermetic.
 */
const enabled = identityStoreIsPostgres();
const email = `pg.it.${Date.now()}@walk-check.example`;
const password = "WalkPhase1!2026#Aa";
const meta = { ipAddress: "127.0.0.1", userAgent: "vitest-postgres" };
let createdUserId: string | null = null;
let issuedOtpCode: string | null = null;

beforeAll(() => {
  // Keep the SQLite side in memory so the assertions about "nothing landed in
  // the other store" cannot touch a developer database.
  process.env.WALK_DB_PATH = ":memory:";
});

describe.skipIf(!enabled)("PostgreSQL identity store", () => {
  it("registers a durable user with its four accounts", async () => {
    const reg = await registerIdentity({
      fullName: "Postgres Integration",
      email,
      phone: null,
      password,
      country: "Portugal",
      ...meta,
    });
    createdUserId = reg.user.id;
    // With PostgreSQL the OTP is issued inside the registration transaction.
    expect(reg.otp).toBeDefined();
    expect(reg.otp?.alreadyVerified).toBe(false);
    expect(reg.otp?.rawOtpCode).toMatch(/^\d{6}$/);
    issuedOtpCode = reg.otp?.rawOtpCode ?? null;

    const user = await pgFindUserByIdentifier(email);
    expect(user).not.toBeNull();
    expect(String(user?.id)).toBe(reg.user.id);

    const accounts = await queryPostgres<{ currency: string }>(
      "SELECT currency FROM accounts WHERE user_id = $1 ORDER BY currency",
      [reg.user.id]
    );
    expect(accounts.rows.map((r) => r.currency)).toEqual(["EUR", "GBP", "MZN", "USD"]);

    const session = await sessionIdentity(reg.sessionToken);
    expect(session?.user.id).toBe(reg.user.id);
  }, 60_000);

  it("serves the wallet from Postgres with ledger-derived balances", async () => {
    const userId = createdUserId!;

    const accounts = await getAccountsForUser(userId);
    expect(accounts).toHaveLength(4);
    expect(accounts.map((a) => a.currency)).toEqual(["EUR", "USD", "GBP", "MZN"]);
    expect(accounts[0]).toMatchObject({
      currency: "EUR",
      isPrimary: true,
      status: "active",
      balanceMinor: 0,
      availableMinor: 0,
      userId,
    });
    expect(accounts[0].accountNumber).toMatch(/^DEMO-PT50-0092-/);

    // The PostgreSQL ledger stores unsigned amounts plus entry_type, so this
    // also proves the sign is applied when the balance is derived.
    const eur = accounts[0];
    const completedTx = `txn_it_completed_${userId.slice(-6)}`;
    const pendingTx = `txn_it_pending_${userId.slice(-6)}`;

    await queryPostgres(
      `INSERT INTO transactions (id, user_id, account_id, type, direction, amount_minor, currency, status)
       VALUES ($1,$2,$3,'deposit','credit',15000,'EUR','completed')`,
      [completedTx, userId, eur.id]
    );
    await queryPostgres(
      `INSERT INTO ledger_entries (id, transaction_id, account_id, user_id, entry_type, amount_minor, currency, balance_after_minor)
       VALUES ($1,$2,$3,$4,'credit',15000,'EUR',15000)`,
      [`led_it_${userId.slice(-6)}`, completedTx, eur.id, userId]
    );
    await queryPostgres(
      `INSERT INTO transactions (id, user_id, account_id, type, direction, amount_minor, fee_minor, currency, status)
       VALUES ($1,$2,$3,'transfer','debit',2500,0,'EUR','pending')`,
      [pendingTx, userId, eur.id]
    );

    const after = await getAccountsForUser(userId);
    expect(after[0].balanceMinor).toBe(15000);
    expect(after[0].pendingDebitMinor).toBe(2500);
    expect(after[0].availableMinor).toBe(12500);
    // Untouched currencies keep a zero balance.
    expect(after.slice(1).every((a) => a.balanceMinor === 0)).toBe(true);
  }, 60_000);

  it("writes the KYC profile and the e-mail OTP in Postgres, not in SQLite", async () => {
    const userId = createdUserId!;

    const kyc = await queryPostgres<{ onboarding_stage: string; kyc_status: string }>(
      "SELECT onboarding_stage, kyc_status FROM kyc_profiles WHERE user_id = $1",
      [userId]
    );
    expect(kyc.rows).toHaveLength(1);
    expect(kyc.rows[0]).toEqual({
      onboarding_stage: "account_created",
      kyc_status: "not_started",
    });

    const otp = await queryPostgres<{
      code_hash: string;
      code_salt: string;
      consumed_at: Date | null;
      attempts: number;
    }>(
      "SELECT code_hash, code_salt, consumed_at, attempts FROM email_otp_codes WHERE user_id = $1",
      [userId]
    );
    expect(otp.rows).toHaveLength(1);
    expect(otp.rows[0].consumed_at).toBeNull();
    expect(otp.rows[0].attempts).toBe(0);
    // Stored hashed, never in clear text.
    expect(otp.rows[0].code_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(otp.rows[0].code_hash).not.toBe(issuedOtpCode);

    const verification = await queryPostgres(
      "SELECT id FROM email_verifications WHERE user_id = $1",
      [userId]
    );
    expect(verification.rows).toHaveLength(1);

    const notification = await queryPostgres(
      "SELECT id FROM notifications WHERE user_id = $1",
      [userId]
    );
    expect(notification.rows).toHaveLength(1);

    // The decisive assertion: the other store knows nothing about this user.
    const db = getDb();
    const tables = ["users", "accounts", "email_otp_codes", "kyc_profiles", "sessions"];
    for (const table of tables) {
      const row = db
        .prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE ${table === "kyc_profiles" ? "user_id" : table === "users" ? "id" : "user_id"} = ?`)
        .get(userId) as { n: number };
      expect({ table, n: Number(row.n) }).toEqual({ table, n: 0 });
    }
  }, 60_000);

  it("verifies the registration OTP in Postgres and advances the KYC stage", async () => {
    const userId = createdUserId!;

    await expect(
      verifyIdentityEmailOtp({ userId, code: "000000", ...meta })
    ).rejects.toMatchObject({ code: "otp_invalid" });

    const result = await verifyIdentityEmailOtp({
      userId,
      code: issuedOtpCode!,
      ...meta,
    });
    expect(result.user.emailVerified).toBe(true);

    const otp = await queryPostgres<{ consumed_at: Date | null }>(
      "SELECT consumed_at FROM email_otp_codes WHERE user_id = $1",
      [userId]
    );
    expect(otp.rows[0].consumed_at).not.toBeNull();

    const kyc = await queryPostgres<{ onboarding_stage: string }>(
      "SELECT onboarding_stage FROM kyc_profiles WHERE user_id = $1",
      [userId]
    );
    expect(kyc.rows[0].onboarding_stage).toBe("email_verified");
  }, 60_000);

  it("rejects a wrong password and accepts the right one on another device", async () => {
    await expect(
      authenticateIdentity({ email, password: "WrongPass!2026Aa", rememberMe: true, ...meta })
    ).rejects.toThrow(/incorretos/i);

    const login = await authenticateIdentity({ email, password, rememberMe: true, ...meta });
    expect(login.user.id).toBe(createdUserId);

    const sessions = await listIdentitySessions(login.user.id);
    expect(sessions.length).toBeGreaterThanOrEqual(2);

    const ctx = await sessionIdentity(login.sessionToken);
    expect(ctx?.sessionId).toBeTruthy();
    await revokeIdentityOtherSessions(login.user.id, ctx!.sessionId);
    expect(await sessionIdentity(login.sessionToken)).not.toBeNull();
  }, 60_000);

  it("revokes the session on logout and refuses it afterwards", async () => {
    const login = await authenticateIdentity({ email, password, rememberMe: false, ...meta });
    expect(await sessionIdentity(login.sessionToken)).not.toBeNull();

    await revokeIdentitySession(login.sessionToken);
    expect(await sessionIdentity(login.sessionToken)).toBeNull();
  }, 60_000);

  afterAll(async () => {
    if (!createdUserId) return;
    // audit rows survive the user delete (ON DELETE SET NULL) by design; remove
    // the ones this test produced so the database is left exactly as found.
    await queryPostgres("DELETE FROM audit_events WHERE entity_id = $1", [createdUserId]);
    await queryPostgres("DELETE FROM users WHERE id = $1", [createdUserId]);
    const leftover = await pgFindUserByIdentifier(email);
    expect(leftover).toBeNull();
  }, 60_000);
});
