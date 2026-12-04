import type { SessionRecord } from "../types";
import {
  identityStoreIsPostgres,
  pgAuthenticateUser,
  pgListUserSessions,
  pgLogAuditEvent,
  pgLogSecurityEvent,
  pgRegisterUser,
  pgRevokeAllOtherSessions,
  pgRevokeSessionByRawToken,
  pgRevokeUserSession,
  pgSessionByRawToken,
} from "../db/identity.repository";
import {
  getEmailOtpCooldownStatus,
  issueEmailOtpCode,
  verifyEmailOtpCode,
} from "./email-otp.service";
import { ensureKycProfile } from "./kyc.service";
import {
  pgEmailOtpCooldown,
  pgEnsureKycProfile,
  pgIssueEmailOtp,
  pgVerifyEmailOtp,
} from "../db/onboarding.repository";
import {
  authenticateUser,
  listUserSessions,
  logAuditEvent,
  logSecurityEvent,
  registerUser,
  revokeAllOtherSessions,
  revokeSessionByRawToken,
  revokeUserSession,
  getSessionByRawToken,
} from "./auth.service";
import type { UserProfile } from "../types";

/**
 * Single entry point for identity reads and writes.
 *
 * PostgreSQL is used only when `WALK_IDENTITY_STORE=postgres` AND a connection
 * URL exists. Anything else keeps the synchronous SQLite path, so local
 * development and the existing test suite are unaffected.
 *
 * Deliberately explicit: the wallet, ledger, KYC and e-mail verification code
 * still read SQLite, so switching the identity store without porting them
 * would sign users into an app that cannot see their own accounts.
 */
export function identityStoreIsPostgresActive(): boolean {
  return identityStoreIsPostgres();
}

export type RegisterInput = {
  fullName: string;
  email: string;
  phone?: string | null;
  password: string;
  country: string;
  ipAddress: string;
  userAgent: string;
};

export type IssuedOtp = {
  alreadyVerified: boolean;
  email: string;
  fullName: string;
  rawOtpCode: string | null;
  expiresAt: string | null;
  cooldownSeconds: number;
};

export type RegisterResult = {
  user: UserProfile;
  sessionToken: string;
  expiresAt: string;
  verificationTokenDev: string;
  /**
   * Present when the store issued the first e-mail OTP as part of the
   * registration transaction (PostgreSQL). Absent on SQLite, where the caller
   * issues it afterwards as before.
   */
  otp?: IssuedOtp;
};

export async function registerIdentity(input: RegisterInput): Promise<RegisterResult> {
  return identityStoreIsPostgres() ? pgRegisterUser(input) : registerUser(input);
}

export async function authenticateIdentity(input: {
  email: string;
  password: string;
  rememberMe: boolean;
  ipAddress: string;
  userAgent: string;
}): Promise<{ user: UserProfile; sessionToken: string; expiresAt: string }> {
  return identityStoreIsPostgres() ? pgAuthenticateUser(input) : authenticateUser(input);
}

export async function sessionIdentity(
  rawToken: string | undefined | null
): Promise<{ user: UserProfile; sessionId: string } | null> {
  return identityStoreIsPostgres() ? pgSessionByRawToken(rawToken) : getSessionByRawToken(rawToken);
}

export async function revokeIdentitySession(rawToken: string | undefined): Promise<void> {
  return identityStoreIsPostgres()
    ? pgRevokeSessionByRawToken(rawToken)
    : revokeSessionByRawToken(rawToken);
}

export async function listIdentitySessions(
  userId: string,
  currentSessionId?: string
): Promise<SessionRecord[]> {
  return identityStoreIsPostgres()
    ? pgListUserSessions(userId, currentSessionId)
    : listUserSessions(userId, currentSessionId);
}

export async function revokeIdentitySessionById(
  userId: string,
  sessionId: string,
  ipAddress = "0.0.0.0",
  userAgent = "WALK Session Manager"
): Promise<boolean> {
  return identityStoreIsPostgres()
    ? pgRevokeUserSession(userId, sessionId)
    : revokeUserSession(userId, sessionId, ipAddress, userAgent);
}

export async function revokeIdentityOtherSessions(
  userId: string,
  currentSessionId: string,
  ipAddress = "0.0.0.0",
  userAgent = "WALK Session Manager"
): Promise<number> {
  return identityStoreIsPostgres()
    ? pgRevokeAllOtherSessions(userId, currentSessionId)
    : revokeAllOtherSessions(userId, currentSessionId, ipAddress, userAgent);
}

export async function issueIdentityEmailOtp(params: {
  userId: string;
  ipAddress: string;
  userAgent: string;
  skipCooldown?: boolean;
}): Promise<IssuedOtp> {
  return identityStoreIsPostgres() ? pgIssueEmailOtp(params) : issueEmailOtpCode(params);
}

export async function emailOtpCooldownIdentity(userId: string): Promise<{
  cooldownRemainingSeconds: number;
  hasActiveOtp: boolean;
  expiresAt: string | null;
}> {
  return identityStoreIsPostgres()
    ? pgEmailOtpCooldown(userId)
    : getEmailOtpCooldownStatus(userId);
}

export async function verifyIdentityEmailOtp(params: {
  userId: string;
  code: string;
  ipAddress: string;
  userAgent: string;
}): Promise<{ verified: true; user: UserProfile }> {
  return identityStoreIsPostgres()
    ? pgVerifyEmailOtp(params)
    : verifyEmailOtpCode(params);
}

export async function ensureIdentityKycProfile(userId: string): Promise<void> {
  if (identityStoreIsPostgres()) {
    await pgEnsureKycProfile(userId);
    return;
  }
  ensureKycProfile(userId);
}

export async function logSecurityIdentity(params: {
  userId: string;
  eventType: string;
  severity: "info" | "warning" | "critical";
  summary: string;
  ipAddress: string;
  userAgent: string;
}): Promise<void> {
  if (identityStoreIsPostgres()) {
    await pgLogSecurityEvent(params);
    return;
  }
  logSecurityEvent(params);
}

export async function logAuditIdentity(params: {
  userId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  status: "success" | "failure" | "pending";
  details: string;
}): Promise<void> {
  if (identityStoreIsPostgres()) {
    await pgLogAuditEvent(params);
    return;
  }
  logAuditEvent(params);
}
