import { generateId, hashPassword } from "@/lib/security/crypto";
import { SUPPORTED_CURRENCIES } from "@/lib/types";
import { runD1Migrations, splitD1Statements } from "./d1-migrations";
import { SQLITE_SCHEMA } from "./schema";

/**
 * Minimal structural types for the Cloudflare D1 binding.
 * Kept local so the app can compile and test without @cloudflare/workers-types.
 */
export interface D1ResultLike<T = Record<string, unknown>> {
  results?: T[];
  success?: boolean;
  meta?: { changes?: number; last_row_id?: number };
}

export interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1ResultLike<T>>;
  run(): Promise<D1ResultLike>;
}

export interface D1BindingLike {
  prepare(sql: string): D1PreparedStatementLike;
  batch?(statements: D1PreparedStatementLike[]): Promise<D1ResultLike[]>;
  exec?(sql: string): Promise<unknown>;
}

export interface D1Runtime {
  db: D1BindingLike;
  /** Cloudflare waitUntil, used for fire-and-forget audit writes. */
  waitUntil?: (promise: Promise<unknown>) => void;
}

const globalForD1 = globalThis as unknown as {
  __walkD1Binding?: D1BindingLike | null;
  __walkD1Runtime?: D1Runtime | null;
  __walkD1Ready?: Promise<D1BindingLike | null>;
};

/** Synchronous access to the already-resolved D1 runtime (null off Workers). */
export function getCachedD1Runtime(): D1Runtime | null {
  return globalForD1.__walkD1Runtime ?? null;
}

export function setD1RuntimeForTests(runtime: D1Runtime | null): void {
  globalForD1.__walkD1Runtime = runtime;
  globalForD1.__walkD1Binding = runtime ? runtime.db : null;
  globalForD1.__walkD1Ready = undefined;
}

/**
 * Returns the D1 binding when the app runs on Cloudflare (Freebuff Sites),
 * and null everywhere else (Node, tests, Vercel).
 */
export async function getD1Binding(): Promise<D1BindingLike | null> {
  if (globalForD1.__walkD1Binding !== undefined) {
    return globalForD1.__walkD1Binding;
  }
  try {
    const mod = await import("@opennextjs/cloudflare");
    const context = await mod.getCloudflareContext({ async: true });
    const env = context?.env as { DB?: D1BindingLike } | undefined;
    const db = env?.DB ?? null;
    globalForD1.__walkD1Binding = db;
    if (db) {
      const ctx = (context as { ctx?: { waitUntil?: (p: Promise<unknown>) => void } })
        ?.ctx;
      globalForD1.__walkD1Runtime = {
        db,
        waitUntil:
          typeof ctx?.waitUntil === "function"
            ? (promise) => ctx.waitUntil!(promise)
            : undefined,
      };
    }
  } catch {
    globalForD1.__walkD1Binding = null;
  }
  return globalForD1.__walkD1Binding ?? null;
}

/** True when the request is served by Cloudflare D1. */
export async function hasD1(): Promise<boolean> {
  return (await getD1Binding()) !== null;
}

/**
 * DDL statements for the initial D1 schema: the SQLite schema without PRAGMA
 * statements (D1 rejects some of them and manages the file format itself).
 * Exported for the migration definition and tests.
 */
export function d1SchemaStatements(): string[] {
  return splitD1Statements(SQLITE_SCHEMA);
}

/**
 * Applies pending versioned migrations and records them in
 * `schema_migrations`, so a boot only runs the DDL that is still missing.
 * Kept as a compatibility alias for the old full-schema boot hook.
 */
export async function ensureD1Schema(db: D1BindingLike): Promise<void> {
  await runD1Migrations(db);
}

export const DEMO_USER_ID = "usr_walk_demo_daniel";
export const DEMO_EMAIL = "daniel@walk.demo";
export const DEMO_PASSWORD = "WalkDemo2026!";

const DEMO_ACCOUNTS: ReadonlyArray<{
  id: string;
  currency: string;
  accountNumber: string;
  primary: number;
}> = [
  { id: "acc_walk_demo_eur", currency: "EUR", accountNumber: "DEMO-PT50-0092-0001", primary: 1 },
  { id: "acc_walk_demo_usd", currency: "USD", accountNumber: "DEMO-PT50-0092-0002", primary: 0 },
  { id: "acc_walk_demo_gbp", currency: "GBP", accountNumber: "DEMO-PT50-0092-0003", primary: 0 },
  { id: "acc_walk_demo_mzn", currency: "MZN", accountNumber: "DEMO-PT50-0092-0004", primary: 0 },
];

/**
 * Seeds the demo user + accounts when the `users` table is empty.
 * Only what authentication and account listing need; the rest of the demo
 * data (transactions, beneficiaries, cards) stays in the SQLite seed for now.
 */
export async function ensureD1DemoData(db: D1BindingLike): Promise<void> {
  const existing = await db
    .prepare("SELECT COUNT(*) AS count FROM users")
    .first<{ count: number }>();
  if (existing && Number(existing.count) > 0) return;

  const now = new Date().toISOString();
  const insertUser = db
    .prepare(
      `INSERT OR IGNORE INTO users (
        id, email, password_hash, email_verified, full_name, phone, country,
        preferred_language, timezone, display_currency, onboarding_step,
        onboarding_completed, verification_status, daily_transfer_limit_minor,
        is_demo_account, created_at, updated_at
      ) VALUES (?, ?, ?, 1, ?, ?, 'Portugal', 'pt-PT', 'Europe/Lisbon', 'EUR', 3, 1, 'demo_only', 500000, 1, ?, ?)`
    )
    .bind(
      DEMO_USER_ID,
      DEMO_EMAIL,
      hashPassword(DEMO_PASSWORD),
      "Daniel Matola",
      "+351 910 000 000",
      now,
      now
    );

  const accountStatements = DEMO_ACCOUNTS.map((account) =>
    db
      .prepare(
        `INSERT OR IGNORE INTO accounts (
          id, user_id, currency, account_number, status, is_primary, created_at
        ) VALUES (?, ?, ?, ?, 'active', ?, ?)`
      )
      .bind(
        account.id,
        DEMO_USER_ID,
        account.currency,
        account.accountNumber,
        account.primary,
        now
      )
  );

  if (db.batch) {
    await db.batch([insertUser, ...accountStatements]);
  } else {
    for (const statement of [insertUser, ...accountStatements]) {
      await statement.run();
    }
  }
}

/** Binding with schema + demo data ensured once per isolate. */
export async function getReadyD1(): Promise<D1BindingLike | null> {
  const db = await getD1Binding();
  if (!db) return null;
  if (!globalForD1.__walkD1Ready) {
    globalForD1.__walkD1Ready = (async () => {
      await ensureD1Schema(db);
      await ensureD1DemoData(db);
      return db;
    })();
  }
  return globalForD1.__walkD1Ready;
}

/* ------------------------------- queries ------------------------------- */

export interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  full_name: string;
  email_verified: number;
  country: string;
  preferred_language: string;
  timezone: string;
  display_currency: string;
  hide_balances_default: number;
  daily_transfer_limit_minor: number;
  verification_status: string;
  onboarding_step: number;
  onboarding_completed: number;
  is_demo_account: number;
  closed_at: string | null;
}

export async function d1FindUserByEmail(
  db: D1BindingLike,
  email: string
): Promise<UserRow | null> {
  return db
    .prepare("SELECT * FROM users WHERE lower(email) = lower(?) LIMIT 1")
    .bind(email)
    .first<UserRow>();
}

export interface SessionRow {
  id: string;
  user_id: string;
  token_hash: string;
  device_label: string;
  user_agent?: string | null;
  ip_address?: string | null;
  created_at: string;
  last_active_at: string;
  expires_at: string;
  revoked_at: string | null;
}

export async function d1InsertSession(
  db: D1BindingLike,
  session: Omit<SessionRow, "revoked_at"> & {
    userAgent?: string;
    ipAddress?: string;
  }
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO sessions (
        id, user_id, token_hash, device_label, user_agent, ip_address,
        created_at, last_active_at, expires_at, revoked_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`
    )
    .bind(
      session.id,
      session.user_id,
      session.token_hash,
      session.device_label,
      (session.userAgent ?? session.device_label).slice(0, 240),
      session.ipAddress ?? "0.0.0.0",
      session.created_at,
      session.last_active_at,
      session.expires_at
    )
    .run();
}

export async function d1FindSessionByTokenHash(
  db: D1BindingLike,
  tokenHash: string
): Promise<SessionRow | null> {
  return db
    .prepare("SELECT * FROM sessions WHERE token_hash = ? LIMIT 1")
    .bind(tokenHash)
    .first<SessionRow>();
}

export async function d1RevokeSessionByTokenHash(
  db: D1BindingLike,
  tokenHash: string,
  revokedAt: string
): Promise<void> {
  await db
    .prepare(
      "UPDATE sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL"
    )
    .bind(revokedAt, tokenHash)
    .run();
}

export interface AccountRow {
  id: string;
  user_id: string;
  currency: string;
  account_number: string;
  status: string;
  is_primary: number;
  created_at: string;
}

export async function d1ListAccounts(
  db: D1BindingLike,
  userId: string
): Promise<AccountRow[]> {
  const result = await db
    .prepare(
      "SELECT * FROM accounts WHERE user_id = ? AND status = 'active' ORDER BY is_primary DESC, currency ASC"
    )
    .bind(userId)
    .all<AccountRow>();
  return result.results ?? [];
}

/* --------------------------- session operations --------------------------- */

export async function d1FindUserById(
  db: D1BindingLike,
  userId: string
): Promise<UserRow | null> {
  return db.prepare("SELECT * FROM users WHERE id = ? LIMIT 1").bind(userId).first<UserRow>();
}

export async function d1TouchSession(
  db: D1BindingLike,
  sessionId: string,
  nowIso: string
): Promise<void> {
  await db
    .prepare("UPDATE sessions SET last_active_at = ? WHERE id = ?")
    .bind(nowIso, sessionId)
    .run();
}

export async function d1RevokeByTokenHash(
  db: D1BindingLike,
  tokenHash: string,
  nowIso: string
): Promise<number> {
  const result = await db
    .prepare(
      "UPDATE sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL"
    )
    .bind(nowIso, tokenHash)
    .run();
  return Number(result.meta?.changes ?? 0);
}

export async function d1RevokeSessionById(
  db: D1BindingLike,
  userId: string,
  sessionId: string,
  nowIso: string
): Promise<number> {
  const result = await db
    .prepare(
      "UPDATE sessions SET revoked_at = ? WHERE id = ? AND user_id = ? AND revoked_at IS NULL"
    )
    .bind(nowIso, sessionId, userId)
    .run();
  return Number(result.meta?.changes ?? 0);
}

export async function d1RevokeOtherSessions(
  db: D1BindingLike,
  userId: string,
  keepSessionId: string,
  nowIso: string
): Promise<number> {
  const result = await db
    .prepare(
      "UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND id != ? AND revoked_at IS NULL"
    )
    .bind(nowIso, userId, keepSessionId)
    .run();
  return Number(result.meta?.changes ?? 0);
}

export async function d1ListActiveSessions(
  db: D1BindingLike,
  userId: string,
  nowIso: string
): Promise<SessionRow[]> {
  const result = await db
    .prepare(
      "SELECT * FROM sessions WHERE user_id = ? AND revoked_at IS NULL AND expires_at > ? ORDER BY last_active_at DESC"
    )
    .bind(userId, nowIso)
    .all<SessionRow>();
  return result.results ?? [];
}

export async function d1InsertSecurityEvent(
  db: D1BindingLike,
  event: {
    id: string;
    userId: string;
    eventType: string;
    severity: string;
    summary: string;
    ipAddress: string;
    userAgent: string;
    sessionId?: string | null;
    result?: string;
    createdAt: string;
  }
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO security_events (
        id, user_id, event_type, severity, summary, ip_address, user_agent,
        session_id, result, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      event.id,
      event.userId,
      event.eventType,
      event.severity,
      event.summary,
      event.ipAddress,
      event.userAgent.slice(0, 200),
      event.sessionId ?? null,
      event.result ?? "success",
      event.createdAt
    )
    .run();
}

/* ------------------------- authentication operations ---------------------- */

export async function d1FindUserByPhoneDigits(
  db: D1BindingLike,
  digits: string
): Promise<UserRow | null> {
  const result = await db
    .prepare("SELECT * FROM users WHERE phone IS NOT NULL AND phone != ''")
    .all<UserRow>();
  const matches = (result.results ?? []).filter(
    (row) =>
      String((row as unknown as { phone?: string }).phone || "")
        .replace(/\D/g, "") === digits
  );
  return matches.length === 1 ? matches[0] : null;
}

function d1SyntheticAccountNumber(currency: string, suffix: string): string {
  const prefixes: Record<string, string> = {
    EUR: "DEMO-PT50-0092",
    USD: "DEMO-US29-0092",
    GBP: "DEMO-GB81-0092",
    MZN: "DEMO-MZ59-0092",
  };
  return `${prefixes[currency] ?? "DEMO-EU00-0092"}-${suffix}`;
}

/**
 * Creates the user, the four default currency accounts, the e-mail
 * verification token and the welcome notification in one atomic D1 batch.
 */
export async function d1CreateUserWithDefaults(
  db: D1BindingLike,
  input: {
    userId: string;
    email: string;
    passwordHash: string;
    fullName: string;
    phone: string | null;
    country: string;
    now: string;
    verificationTokenHash: string;
    verificationExpiresAt: string;
  }
): Promise<void> {
  const statements = [
    db
      .prepare(
        `INSERT INTO users (
          id, email, password_hash, email_verified, full_name, phone, country,
          display_currency, hide_balances_default, onboarding_step, onboarding_completed,
          verification_status, daily_transfer_limit_minor, travel_mode_country,
          travel_mode_currency, marketing_consent, analytics_consent,
          terms_accepted_at, privacy_accepted_at, is_demo_account, created_at, updated_at
        ) VALUES (?, ?, ?, 0, ?, ?, ?, 'EUR', 0, 1, 0, 'demo_only', 500000, NULL, NULL, 0, 1, ?, ?, 0, ?, ?)`
      )
      .bind(
        input.userId,
        input.email,
        input.passwordHash,
        input.fullName,
        input.phone,
        input.country,
        input.now,
        input.now,
        input.now,
        input.now
      ),
  ];

  for (const currency of SUPPORTED_CURRENCIES) {
    const accountId = generateId("acc");
    statements.push(
      db
        .prepare(
          `INSERT INTO accounts (id, user_id, currency, account_number, status, is_primary, created_at)
           VALUES (?, ?, ?, ?, 'active', ?, ?)`
        )
        .bind(
          accountId,
          input.userId,
          currency,
          d1SyntheticAccountNumber(currency, accountId.slice(-8).toUpperCase()),
          currency === "EUR" ? 1 : 0,
          input.now
        )
    );
  }

  statements.push(
    db
      .prepare(
        `INSERT INTO email_verifications (id, user_id, token_hash, expires_at, used_at, created_at)
         VALUES (?, ?, ?, ?, NULL, ?)`
      )
      .bind(
        generateId("emv"),
        input.userId,
        input.verificationTokenHash,
        input.verificationExpiresAt,
        input.now
      )
  );

  statements.push(
    db
      .prepare(
        `INSERT INTO notifications (id, user_id, category, title, body, read_at, action_href, created_at)
         VALUES (?, ?, 'system', ?, ?, NULL, '/onboarding', ?)`
      )
      .bind(
        generateId("ntf"),
        input.userId,
        "Bem-vindo à WALK",
        "A tua conta em ambiente de demonstração foi criada com saldo inicial 0,00. Conclui o onboarding para configurar moeda e segurança.",
        input.now
      )
  );

  if (db.batch) {
    await db.batch(statements);
    return;
  }
  for (const statement of statements) {
    await statement.run();
  }
}

export async function d1FindEmailVerificationByHash(
  db: D1BindingLike,
  tokenHash: string
): Promise<{ id: string; user_id: string; expires_at: string; used_at: string | null } | null> {
  return db
    .prepare(
      "SELECT id, user_id, expires_at, used_at FROM email_verifications WHERE token_hash = ?"
    )
    .bind(tokenHash)
    .first();
}

export async function d1CompleteEmailVerification(
  db: D1BindingLike,
  params: { verificationId: string; userId: string; now: string }
): Promise<void> {
  const kyc = await db
    .prepare("SELECT onboarding_stage FROM kyc_profiles WHERE user_id = ?")
    .bind(params.userId)
    .first<{ onboarding_stage: string }>();

  const statements = [
    db
      .prepare("UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?")
      .bind(params.now, params.userId),
    db
      .prepare("UPDATE email_verifications SET used_at = ? WHERE id = ?")
      .bind(params.now, params.verificationId),
    db
      .prepare(
        "UPDATE email_otp_codes SET invalidated_at = ? WHERE user_id = ? AND consumed_at IS NULL AND invalidated_at IS NULL"
      )
      .bind(params.now, params.userId),
  ];

  if (!kyc) {
    statements.push(
      db
        .prepare(
          `INSERT INTO kyc_profiles (user_id, onboarding_stage, kyc_status, created_at, updated_at)
           VALUES (?, 'email_verified', 'not_started', ?, ?)`
        )
        .bind(params.userId, params.now, params.now)
    );
  } else if (kyc.onboarding_stage === "account_created") {
    statements.push(
      db
        .prepare(
          "UPDATE kyc_profiles SET onboarding_stage = 'email_verified', updated_at = ? WHERE user_id = ?"
        )
        .bind(params.now, params.userId)
    );
  }

  if (db.batch) {
    await db.batch(statements);
    return;
  }
  for (const statement of statements) {
    await statement.run();
  }
}

export async function d1FindPasswordResetByHash(
  db: D1BindingLike,
  tokenHash: string
): Promise<{ id: string; user_id: string; expires_at: string; used_at: string | null } | null> {
  return db
    .prepare(
      "SELECT id, user_id, expires_at, used_at FROM password_resets WHERE token_hash = ?"
    )
    .bind(tokenHash)
    .first();
}

export async function d1CreatePasswordResetToken(
  db: D1BindingLike,
  params: {
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: string;
    now: string;
  }
): Promise<void> {
  const statements = [
    db
      .prepare("UPDATE password_resets SET used_at = ? WHERE user_id = ? AND used_at IS NULL")
      .bind(params.now, params.userId),
    db
      .prepare(
        "INSERT INTO password_resets (id, user_id, token_hash, expires_at, used_at, created_at) VALUES (?, ?, ?, ?, NULL, ?)"
      )
      .bind(params.id, params.userId, params.tokenHash, params.expiresAt, params.now),
  ];
  if (db.batch) {
    await db.batch(statements);
    return;
  }
  for (const statement of statements) {
    await statement.run();
  }
}

export async function d1CompletePasswordReset(
  db: D1BindingLike,
  params: {
    resetId: string;
    userId: string;
    passwordHash: string;
    now: string;
  }
): Promise<void> {
  const statements = [
    db
      .prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?")
      .bind(params.passwordHash, params.now, params.userId),
    db
      .prepare("UPDATE password_resets SET used_at = ? WHERE id = ?")
      .bind(params.now, params.resetId),
    db
      .prepare(
        "UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL"
      )
      .bind(params.now, params.userId),
    db
      .prepare(
        "UPDATE pin_credentials SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL"
      )
      .bind(params.now, params.userId),
  ];
  if (db.batch) {
    await db.batch(statements);
    return;
  }
  for (const statement of statements) {
    await statement.run();
  }
}

export async function d1CreateEmailVerificationToken(
  db: D1BindingLike,
  params: {
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: string;
    now: string;
  }
): Promise<void> {
  const statements = [
    db
      .prepare("UPDATE email_verifications SET used_at = ? WHERE user_id = ? AND used_at IS NULL")
      .bind(params.now, params.userId),
    db
      .prepare(
        "INSERT INTO email_verifications (id, user_id, token_hash, expires_at, used_at, created_at) VALUES (?, ?, ?, ?, NULL, ?)"
      )
      .bind(params.id, params.userId, params.tokenHash, params.expiresAt, params.now),
  ];
  if (db.batch) {
    await db.batch(statements);
    return;
  }
  for (const statement of statements) {
    await statement.run();
  }
}

/* --------------------------- OAuth identities ---------------------------- */

export interface D1OAuthIdentityRow {
  id: string;
  user_id: string;
  provider: string;
  issuer: string;
  provider_subject: string;
  email: string | null;
  email_verified: number;
  is_private_email: number;
  display_name: string | null;
  created_at: string;
  last_login_at: string;
}

export async function d1FindOAuthIdentity(
  db: D1BindingLike,
  provider: string,
  issuer: string,
  subject: string
): Promise<D1OAuthIdentityRow | null> {
  return db
    .prepare(
      `SELECT * FROM oauth_identities
       WHERE provider = ? AND issuer = ? AND provider_subject = ?
       LIMIT 1`
    )
    .bind(provider, issuer, subject)
    .first<D1OAuthIdentityRow>();
}

export async function d1TouchOAuthIdentity(
  db: D1BindingLike,
  params: {
    id: string;
    now: string;
    email: string | null;
    emailVerified: boolean;
    fullName: string | null;
  }
): Promise<void> {
  await db
    .prepare(
      `UPDATE oauth_identities
       SET last_login_at = ?,
           email = COALESCE(?, email),
           email_verified = CASE WHEN ? = 1 THEN 1 ELSE email_verified END,
           display_name = COALESCE(?, display_name)
       WHERE id = ?`
    )
    .bind(
      params.now,
      params.email,
      params.emailVerified ? 1 : 0,
      params.fullName,
      params.id
    )
    .run();
}

export async function d1InsertOAuthIdentity(
  db: D1BindingLike,
  params: {
    id: string;
    userId: string;
    provider: string;
    issuer: string;
    subject: string;
    email: string | null;
    emailVerified: boolean;
    isPrivateEmail: boolean;
    displayName: string | null;
    now: string;
  }
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO oauth_identities (
        id, user_id, provider, issuer, provider_subject,
        email, email_verified, is_private_email, display_name,
        created_at, last_login_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      params.id,
      params.userId,
      params.provider,
      params.issuer,
      params.subject,
      params.email,
      params.emailVerified ? 1 : 0,
      params.isPrivateEmail ? 1 : 0,
      params.displayName,
      params.now,
      params.now
    )
    .run();
}

/**
 * Creates the OAuth user, its four zero-balance wallets, the stable identity
 * mapping and the welcome notification in a single atomic D1 batch.
 */
export async function d1CreateOAuthUserWithDefaults(
  db: D1BindingLike,
  input: {
    userId: string;
    email: string;
    passwordHash: string;
    emailVerified: boolean;
    fullName: string;
    avatarUrl: string | null;
    now: string;
    accounts: Array<{
      id: string;
      currency: string;
      accountNumber: string;
      isPrimary: boolean;
    }>;
    identity: {
      id: string;
      provider: string;
      issuer: string;
      subject: string;
      email: string | null;
      emailVerified: boolean;
      isPrivateEmail: boolean;
      displayName: string | null;
    };
    notification: { id: string; title: string; body: string; actionHref: string };
  }
): Promise<void> {
  const statements = [
    db
      .prepare(
        `INSERT INTO users (
          id, email, password_hash, email_verified, full_name, avatar_url,
          country, display_currency, onboarding_step, onboarding_completed,
          verification_status, terms_accepted_at, privacy_accepted_at,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'Portugal', 'EUR', 1, 0, 'demo_only', ?, ?, ?, ?)`
      )
      .bind(
        input.userId,
        input.email,
        input.passwordHash,
        input.emailVerified ? 1 : 0,
        input.fullName,
        input.avatarUrl,
        input.now,
        input.now,
        input.now,
        input.now
      ),
  ];

  for (const account of input.accounts) {
    statements.push(
      db
        .prepare(
          `INSERT INTO accounts (id, user_id, currency, account_number, status, is_primary, created_at)
           VALUES (?, ?, ?, ?, 'active', ?, ?)`
        )
        .bind(
          account.id,
          input.userId,
          account.currency,
          account.accountNumber,
          account.isPrimary ? 1 : 0,
          input.now
        )
    );
  }

  statements.push(
    db
      .prepare(
        `INSERT INTO oauth_identities (
          id, user_id, provider, issuer, provider_subject,
          email, email_verified, is_private_email, display_name,
          created_at, last_login_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        input.identity.id,
        input.userId,
        input.identity.provider,
        input.identity.issuer,
        input.identity.subject,
        input.identity.email,
        input.identity.emailVerified ? 1 : 0,
        input.identity.isPrivateEmail ? 1 : 0,
        input.identity.displayName,
        input.now,
        input.now
      )
  );

  statements.push(
    db
      .prepare(
        `INSERT INTO notifications (id, user_id, category, title, body, action_href, created_at)
         VALUES (?, ?, 'security', ?, ?, ?, ?)`
      )
      .bind(
        input.notification.id,
        input.userId,
        input.notification.title,
        input.notification.body,
        input.notification.actionHref,
        input.now
      )
  );

  if (db.batch) {
    await db.batch(statements);
    return;
  }
  for (const statement of statements) {
    await statement.run();
  }
}

export async function d1CreatePendingOAuthLink(
  db: D1BindingLike,
  params: {
    id: string;
    existingUserId: string;
    provider: string;
    issuer: string;
    subject: string;
    email: string;
    emailVerified: boolean;
    isPrivateEmail: boolean;
    displayName: string | null;
    tokenHash: string;
    expiresAt: string;
    now: string;
  }
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO oauth_pending_links (
        id, existing_user_id, provider, issuer, provider_subject,
        email, email_verified, is_private_email, display_name,
        token_hash, expires_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      params.id,
      params.existingUserId,
      params.provider,
      params.issuer,
      params.subject,
      params.email,
      params.emailVerified ? 1 : 0,
      params.isPrivateEmail ? 1 : 0,
      params.displayName,
      params.tokenHash,
      params.expiresAt,
      params.now
    )
    .run();
}

export async function d1FindPendingOAuthLink(
  db: D1BindingLike,
  id: string
): Promise<{
  id: string;
  existing_user_id: string;
  provider: string;
  issuer: string;
  provider_subject: string;
  email: string;
  email_verified: number;
  is_private_email: number;
  display_name: string | null;
  expires_at: string;
  used_at: string | null;
} | null> {
  return db
    .prepare(
      `SELECT id, existing_user_id, provider, issuer, provider_subject,
              email, email_verified, is_private_email, display_name,
              expires_at, used_at
       FROM oauth_pending_links
       WHERE id = ?`
    )
    .bind(id)
    .first();
}

export async function d1ConsumePendingOAuthLink(
  db: D1BindingLike,
  id: string,
  now: string
): Promise<number> {
  const result = await db
    .prepare("UPDATE oauth_pending_links SET used_at = ? WHERE id = ? AND used_at IS NULL")
    .bind(now, id)
    .run();
  return Number(result.meta?.changes ?? 0);
}

export async function d1ListOAuthIdentities(
  db: D1BindingLike,
  userId: string
): Promise<D1OAuthIdentityRow[]> {
  const result = await db
    .prepare(
      `SELECT * FROM oauth_identities WHERE user_id = ? ORDER BY created_at ASC`
    )
    .bind(userId)
    .all<D1OAuthIdentityRow>();
  return result.results ?? [];
}

export async function d1ConsumeOAuthStateOnce(
  db: D1BindingLike,
  params: {
    stateHash: string;
    provider: string;
    now: string;
    expiresAt: string;
  }
): Promise<boolean> {
  await db
    .prepare("DELETE FROM oauth_used_states WHERE expires_at < ?")
    .bind(params.now)
    .run();
  try {
    await db
      .prepare(
        `INSERT INTO oauth_used_states (state_hash, provider, consumed_at, expires_at)
         VALUES (?, ?, ?, ?)`
      )
      .bind(params.stateHash, params.provider, params.now, params.expiresAt)
      .run();
    return true;
  } catch {
    return false;
  }
}

/* ----------------------------- e-mail OTP ------------------------------- */

export interface D1EmailOtpRow {
  id: string;
  user_id: string;
  email: string;
  code_salt: string;
  code_hash: string;
  attempts: number;
  max_attempts: number;
  expires_at: string;
  consumed_at: string | null;
  invalidated_at: string | null;
  created_at: string;
}

export async function d1FindLatestEmailOtp(
  db: D1BindingLike,
  userId: string
): Promise<D1EmailOtpRow | null> {
  return db
    .prepare(
      `SELECT * FROM email_otp_codes
       WHERE user_id = ?
       ORDER BY created_at DESC, rowid DESC
       LIMIT 1`
    )
    .bind(userId)
    .first<D1EmailOtpRow>();
}

export async function d1IssueEmailOtp(
  db: D1BindingLike,
  params: {
    id: string;
    userId: string;
    email: string;
    salt: string;
    codeHash: string;
    maxAttempts: number;
    expiresAt: string;
    now: string;
  }
): Promise<void> {
  const statements = [
    db
      .prepare(
        `UPDATE email_otp_codes
         SET invalidated_at = ?
         WHERE user_id = ? AND consumed_at IS NULL AND invalidated_at IS NULL`
      )
      .bind(params.now, params.userId),
    db
      .prepare(
        `INSERT INTO email_otp_codes (
          id, user_id, email, code_salt, code_hash, attempts, max_attempts,
          expires_at, consumed_at, invalidated_at, created_at
        ) VALUES (?, ?, ?, ?, ?, 0, ?, ?, NULL, NULL, ?)`
      )
      .bind(
        params.id,
        params.userId,
        params.email,
        params.salt,
        params.codeHash,
        params.maxAttempts,
        params.expiresAt,
        params.now
      ),
  ];
  if (db.batch) {
    await db.batch(statements);
    return;
  }
  for (const statement of statements) {
    await statement.run();
  }
}

export async function d1InvalidateEmailOtp(
  db: D1BindingLike,
  id: string,
  now: string
): Promise<void> {
  await db
    .prepare("UPDATE email_otp_codes SET invalidated_at = ? WHERE id = ?")
    .bind(now, id)
    .run();
}

export async function d1SetEmailOtpAttempts(
  db: D1BindingLike,
  params: { id: string; attempts: number; exhausted: boolean; now: string }
): Promise<void> {
  await db
    .prepare(
      `UPDATE email_otp_codes
       SET attempts = ?,
           invalidated_at = CASE WHEN ? = 1 THEN ? ELSE invalidated_at END
       WHERE id = ?`
    )
    .bind(params.attempts, params.exhausted ? 1 : 0, params.now, params.id)
    .run();
}

/** Returns the number of rows consumed: 1 means this request won the race. */
export async function d1ConsumeEmailOtp(
  db: D1BindingLike,
  id: string,
  now: string
): Promise<number> {
  const result = await db
    .prepare(
      `UPDATE email_otp_codes
       SET consumed_at = ?
       WHERE id = ? AND consumed_at IS NULL AND invalidated_at IS NULL`
    )
    .bind(now, id)
    .run();
  return Number(result.meta?.changes ?? 0);
}

/** Marks the account verified, retires legacy link tokens and advances KYC. */
export async function d1CompleteEmailOtpVerification(
  db: D1BindingLike,
  params: { userId: string; now: string }
): Promise<void> {
  const kyc = await db
    .prepare("SELECT onboarding_stage FROM kyc_profiles WHERE user_id = ?")
    .bind(params.userId)
    .first<{ onboarding_stage: string }>();

  const statements = [
    db
      .prepare("UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?")
      .bind(params.now, params.userId),
    db
      .prepare("UPDATE email_verifications SET used_at = ? WHERE user_id = ? AND used_at IS NULL")
      .bind(params.now, params.userId),
    db
      .prepare(
        "UPDATE email_otp_codes SET invalidated_at = ? WHERE user_id = ? AND consumed_at IS NULL AND invalidated_at IS NULL"
      )
      .bind(params.now, params.userId),
  ];

  if (!kyc) {
    statements.push(
      db
        .prepare(
          `INSERT INTO kyc_profiles (user_id, onboarding_stage, kyc_status, created_at, updated_at)
           VALUES (?, 'email_verified', 'not_started', ?, ?)`
        )
        .bind(params.userId, params.now, params.now)
    );
  } else if (kyc.onboarding_stage === "account_created") {
    statements.push(
      db
        .prepare(
          "UPDATE kyc_profiles SET onboarding_stage = 'email_verified', updated_at = ? WHERE user_id = ?"
        )
        .bind(params.now, params.userId)
    );
  }

  if (db.batch) {
    await db.batch(statements);
    return;
  }
  for (const statement of statements) {
    await statement.run();
  }
}

export async function d1UpdateUnverifiedEmail(
  db: D1BindingLike,
  params: { userId: string; email: string; now: string }
): Promise<void> {
  const statements = [
    db
      .prepare("UPDATE users SET email = ?, updated_at = ? WHERE id = ?")
      .bind(params.email, params.now, params.userId),
    db
      .prepare(
        "UPDATE email_otp_codes SET invalidated_at = ? WHERE user_id = ? AND consumed_at IS NULL AND invalidated_at IS NULL"
      )
      .bind(params.now, params.userId),
    db
      .prepare("UPDATE email_verifications SET used_at = ? WHERE user_id = ? AND used_at IS NULL")
      .bind(params.now, params.userId),
  ];
  if (db.batch) {
    await db.batch(statements);
    return;
  }
  for (const statement of statements) {
    await statement.run();
  }
}
