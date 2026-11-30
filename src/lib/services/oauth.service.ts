import crypto from "node:crypto";
import { getDb, runInTransaction } from "../db";
import {
  generateId,
  generateOpaqueToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from "../security/crypto";
import {
  generateAppleClientSecret,
  normalizeBooleanClaim,
  OidcVerificationError,
  sealPendingLinkToken,
  unsealPendingLinkToken,
  verifyOidcIdToken,
  type JsonWebKeyWithKid,
  type OAuthProvider,
  type VerifiedIdTokenClaims,
} from "../security/oidc";
import {
  AuthError,
  getUserProfileById,
  logAuditEvent,
  logSecurityEvent,
} from "./auth.service";
import type { UserProfile } from "../types";
import { isTransactionalEmailConfigured } from "./email.service";

export const OAUTH_TX_COOKIE_NAME = "walk_oauth_tx";
export const OAUTH_LINK_COOKIE_NAME = "walk_oauth_link";

export const GOOGLE_AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
export const GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
export const GOOGLE_JWKS_URI = "https://www.googleapis.com/oauth2/v3/certs";
export const GOOGLE_ISSUERS = ["https://accounts.google.com", "accounts.google.com"];

export const APPLE_AUTH_ENDPOINT = "https://appleid.apple.com/auth/authorize";
export const APPLE_TOKEN_ENDPOINT = "https://appleid.apple.com/auth/token";
export const APPLE_JWKS_URI = "https://appleid.apple.com/auth/keys";
export const APPLE_ISSUERS = ["https://appleid.apple.com"];

const OAUTH_LINK_TTL_MS = 10 * 60 * 1000; // 10 minutes

export interface AuthProvidersStatus {
  google: {
    configured: boolean;
    label: string;
  };
  apple: {
    configured: boolean;
    label: string;
  };
  email: {
    configured: true;
    transactionalEmailConfigured: boolean;
  };
}

function isRealEnvValue(val: string | undefined): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (
    lower.includes("replace-with") ||
    lower.includes("your-google") ||
    lower.includes("your-apple") ||
    lower.includes("your_") ||
    lower === "changeme" ||
    lower === "example"
  ) {
    return false;
  }
  return true;
}

export function getGoogleConfig(): {
  clientId: string;
  clientSecret: string;
} | null {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!isRealEnvValue(clientId) || !isRealEnvValue(clientSecret)) {
    return null;
  }
  return { clientId: clientId!, clientSecret: clientSecret! };
}

export function getAppleConfig(): {
  clientId: string;
  teamId: string;
  keyId: string;
  privateKey: string;
} | null {
  const clientId = process.env.APPLE_CLIENT_ID?.trim();
  const teamId = process.env.APPLE_TEAM_ID?.trim();
  const keyId = process.env.APPLE_KEY_ID?.trim();
  const privateKey = process.env.APPLE_PRIVATE_KEY?.trim();

  if (
    !isRealEnvValue(clientId) ||
    !isRealEnvValue(teamId) ||
    !isRealEnvValue(keyId) ||
    !isRealEnvValue(privateKey)
  ) {
    return null;
  }

  return {
    clientId: clientId!,
    teamId: teamId!,
    keyId: keyId!,
    privateKey: privateKey!,
  };
}

export function getAuthProvidersStatus(): AuthProvidersStatus {
  return {
    google: {
      configured: getGoogleConfig() !== null,
      label: "Google",
    },
    apple: {
      configured: getAppleConfig() !== null,
      label: "Apple",
    },
    email: {
      configured: true,
      transactionalEmailConfigured: isTransactionalEmailConfigured(),
    },
  };
}

/**
 * Resolves the canonical application origin for OAuth redirect_uri.
 * Prefers explicit WALK_APP_URL / NEXT_PUBLIC_APP_URL when set so Google/Apple
 * redirect URIs always match registered console values.
 */
export function resolveOAuthOrigin(request: Request): string {
  const explicit =
    process.env.WALK_APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (explicit && /^https?:\/\//i.test(explicit)) {
    return explicit.replace(/\/+$/, "");
  }

  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();

  if (forwardedHost) {
    const proto = forwardedProto === "http" ? "http" : "https";
    return `${proto}://${forwardedHost}`;
  }

  const url = new URL(request.url);
  return url.origin;
}

export function getGoogleCallbackUrl(origin: string): string {
  return `${origin.replace(/\/+$/, "")}/api/auth/oauth/google/callback`;
}

export function getAppleCallbackUrl(origin: string): string {
  return `${origin.replace(/\/+$/, "")}/api/auth/oauth/apple/callback`;
}

export function sanitizeInternalNextPath(nextParam: string | null | undefined): string {
  if (!nextParam) return "/app";
  const trimmed = nextParam.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return "/app";
  }
  try {
    const parsed = new URL(trimmed, "https://walk.internal");
    if (parsed.origin !== "https://walk.internal") return "/app";
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return "/app";
  }
}

export function buildGoogleAuthorizationUrl(params: {
  clientId: string;
  redirectUri: string;
  state: string;
  nonce: string;
  codeChallenge: string;
}): string {
  const url = new URL(GOOGLE_AUTH_ENDPOINT);
  url.searchParams.set("client_id", params.clientId);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", params.state);
  url.searchParams.set("nonce", params.nonce);
  url.searchParams.set("code_challenge", params.codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("prompt", "select_account");
  return url.toString();
}

export function buildAppleAuthorizationUrl(params: {
  clientId: string;
  redirectUri: string;
  state: string;
  nonce: string;
}): string {
  const url = new URL(APPLE_AUTH_ENDPOINT);
  url.searchParams.set("client_id", params.clientId);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("response_mode", "form_post");
  url.searchParams.set("scope", "name email");
  url.searchParams.set("state", params.state);
  url.searchParams.set("nonce", params.nonce);
  return url.toString();
}

/**
 * Prevents callback replay by recording each consumed OAuth state hash atomically.
 * Returns true if this state has not been seen before and is now reserved.
 */
export function consumeOAuthStateOnce(
  provider: OAuthProvider,
  state: string
): boolean {
  const db = getDb();
  const nowIso = new Date().toISOString();
  const expiresIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const stateHash = hashToken(`${provider}:${state}`);

  // Clean up expired entries opportunistically
  db.prepare("DELETE FROM oauth_used_states WHERE expires_at < ?").run(nowIso);

  try {
    db.prepare(
      `INSERT INTO oauth_used_states (state_hash, provider, consumed_at, expires_at)
       VALUES (?, ?, ?, ?)`
    ).run(stateHash, provider, nowIso, expiresIso);
    return true;
  } catch {
    return false;
  }
}

export interface OAuthNormalizedIdentity {
  provider: OAuthProvider;
  issuer: string;
  subject: string;
  email: string | null;
  emailVerified: boolean;
  isPrivateEmail: boolean;
  fullName: string | null;
  avatarUrl: string | null;
}

export async function exchangeAndVerifyGoogleCode(params: {
  code: string;
  codeVerifier: string;
  redirectUri: string;
  expectedNonce: string;
  config?: { clientId: string; clientSecret: string };
  fetchImpl?: typeof fetch;
  jwksOverride?: JsonWebKeyWithKid[];
  nowMs?: number;
}): Promise<OAuthNormalizedIdentity> {
  const cfg = params.config ?? getGoogleConfig();
  if (!cfg) {
    throw new AuthError("provider_not_configured", "Google OAuth não está configurado.", 503);
  }

  const fetchImpl = params.fetchImpl ?? fetch;
  const body = new URLSearchParams({
    code: params.code,
    client_id: cfg.clientId,
    client_secret: cfg.clientSecret,
    redirect_uri: params.redirectUri,
    grant_type: "authorization_code",
    code_verifier: params.codeVerifier,
  });

  const tokenRes = await fetchImpl(GOOGLE_TOKEN_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body: body.toString(),
    cache: "no-store",
  });

  if (!tokenRes.ok) {
    throw new AuthError(
      "provider_token_exchange_failed",
      "Não foi possível concluir a validação com o Google.",
      502
    );
  }

  const tokenData = (await tokenRes.json()) as {
    id_token?: string;
    access_token?: string;
    error?: string;
  };

  if (!tokenData.id_token) {
    throw new AuthError(
      "missing_id_token",
      "O Google não devolveu um token de identidade válido.",
      502
    );
  }

  const claims: VerifiedIdTokenClaims = await verifyOidcIdToken({
    idToken: tokenData.id_token,
    expectedIssuers: GOOGLE_ISSUERS,
    expectedAudience: cfg.clientId,
    expectedNonce: params.expectedNonce,
    jwksUri: GOOGLE_JWKS_URI,
    fetchImpl,
    jwksOverride: params.jwksOverride,
    nowMs: params.nowMs,
  });

  const email = claims.email ? claims.email.trim().toLowerCase() : null;
  const fullName =
    claims.name?.trim() ||
    [claims.given_name, claims.family_name].filter(Boolean).join(" ").trim() ||
    null;

  return {
    provider: "google",
    issuer: claims.iss === "accounts.google.com" ? "https://accounts.google.com" : claims.iss,
    subject: claims.sub,
    email,
    emailVerified: normalizeBooleanClaim(claims.email_verified),
    isPrivateEmail: false,
    fullName,
    avatarUrl: typeof claims.picture === "string" && claims.picture.startsWith("https://")
      ? claims.picture
      : null,
  };
}

export function parseAppleUserPayload(rawUser: string | null | undefined): {
  fullName: string | null;
  email: string | null;
} {
  if (!rawUser) return { fullName: null, email: null };
  try {
    const parsed = JSON.parse(rawUser) as {
      name?: { firstName?: string; lastName?: string };
      email?: string;
    };
    const parts = [
      parsed.name?.firstName?.trim(),
      parsed.name?.lastName?.trim(),
    ].filter((s): s is string => Boolean(s));
    const fullName = parts.length > 0 ? parts.join(" ").slice(0, 80) : null;
    const email =
      typeof parsed.email === "string" && parsed.email.includes("@")
        ? parsed.email.trim().toLowerCase()
        : null;
    return { fullName, email };
  } catch {
    return { fullName: null, email: null };
  }
}

export async function exchangeAndVerifyAppleCode(params: {
  code: string;
  redirectUri: string;
  expectedNonce: string;
  rawUserJson?: string | null;
  config?: { clientId: string; teamId: string; keyId: string; privateKey: string };
  fetchImpl?: typeof fetch;
  jwksOverride?: JsonWebKeyWithKid[];
  nowMs?: number;
}): Promise<OAuthNormalizedIdentity> {
  const cfg = params.config ?? getAppleConfig();
  if (!cfg) {
    throw new AuthError("provider_not_configured", "Sign in with Apple não está configurado.", 503);
  }

  const fetchImpl = params.fetchImpl ?? fetch;
  const nowSec = Math.floor((params.nowMs ?? Date.now()) / 1000);
  const clientSecret = generateAppleClientSecret({
    teamId: cfg.teamId,
    clientId: cfg.clientId,
    keyId: cfg.keyId,
    privateKeyPem: cfg.privateKey,
    nowSec,
  });

  const body = new URLSearchParams({
    client_id: cfg.clientId,
    client_secret: clientSecret,
    code: params.code,
    grant_type: "authorization_code",
    redirect_uri: params.redirectUri,
  });

  const tokenRes = await fetchImpl(APPLE_TOKEN_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body: body.toString(),
    cache: "no-store",
  });

  if (!tokenRes.ok) {
    throw new AuthError(
      "provider_token_exchange_failed",
      "Não foi possível concluir a validação com a Apple.",
      502
    );
  }

  const tokenData = (await tokenRes.json()) as {
    id_token?: string;
    access_token?: string;
    error?: string;
  };

  if (!tokenData.id_token) {
    throw new AuthError(
      "missing_id_token",
      "A Apple não devolveu um token de identidade válido.",
      502
    );
  }

  const claims: VerifiedIdTokenClaims = await verifyOidcIdToken({
    idToken: tokenData.id_token,
    expectedIssuers: APPLE_ISSUERS,
    expectedAudience: cfg.clientId,
    expectedNonce: params.expectedNonce,
    jwksUri: APPLE_JWKS_URI,
    fetchImpl,
    jwksOverride: params.jwksOverride,
    nowMs: params.nowMs,
  });

  // Apple sends the user's name ONLY on the very first authorization in the POST `user` field.
  // Subsequent logins omit `user` completely — we handle both cases gracefully.
  const firstLoginUser = parseAppleUserPayload(params.rawUserJson);
  const email = claims.email
    ? claims.email.trim().toLowerCase()
    : firstLoginUser.email;
  const isPrivateEmail =
    normalizeBooleanClaim(claims.is_private_email) ||
    Boolean(email && email.endsWith("@privaterelay.appleid.com"));

  return {
    provider: "apple",
    issuer: claims.iss,
    subject: claims.sub,
    email,
    emailVerified: normalizeBooleanClaim(claims.email_verified),
    isPrivateEmail,
    fullName: firstLoginUser.fullName,
    avatarUrl: null,
  };
}

export function maskEmailForDisplay(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "***";
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}***@${domain}`;
}

function buildAccountNumber(currency: string): string {
  const randomDigits = crypto.randomInt(10_000_000, 99_999_999);
  const tailDigits = crypto.randomInt(1000, 9999);
  if (currency === "EUR") return `PT50 0099 0${randomDigits} ${tailDigits}`;
  if (currency === "USD") return `US-WLK-${randomDigits}-${tailDigits}`;
  if (currency === "GBP") return `GB-WLK-${randomDigits}-${tailDigits}`;
  return `MZ59 0099 0${randomDigits} ${tailDigits}`;
}

function deriveSafeInitialName(identity: OAuthNormalizedIdentity): string {
  if (identity.fullName && identity.fullName.trim().length >= 2) {
    return identity.fullName.trim().slice(0, 80);
  }
  if (identity.email && !identity.isPrivateEmail) {
    const local = identity.email.split("@")[0]?.replace(/[._-]+/g, " ").trim();
    if (local && local.length >= 2) {
      return local
        .split(/\s+/)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ")
        .slice(0, 80);
    }
  }
  return "Utilizador WALK";
}

export type OAuthResolutionResult =
  | {
      outcome: "authenticated";
      user: UserProfile;
      isNewUser: boolean;
    }
  | {
      outcome: "link_required";
      sealedLinkToken: string;
      maskedEmail: string;
      provider: OAuthProvider;
    };

/**
 * Resolves a verified OAuth identity to a WALK user inside an atomic IMMEDIATE transaction:
 * 1. Existing `(provider, issuer, subject)` -> authenticates existing linked user (even if Apple omits name/email on repeat logins!).
 * 2. Matching email on an existing WALK account -> NEVER auto-links! Issues a short-lived pending link challenge requiring explicit proof of control of the existing account (password confirmation).
 * 3. No existing user -> creates a brand-new WALK account + 4 zero-balance multi-currency wallets + `oauth_identities` row atomically.
 */
export function resolveVerifiedOAuthIdentity(params: {
  identity: OAuthNormalizedIdentity;
  ipAddress: string;
  userAgent: string;
}): OAuthResolutionResult {
  const { identity, ipAddress, userAgent } = params;
  const nowIso = new Date().toISOString();

  return runInTransaction((db) => {
    // 1. Check stable provider identity: (provider, issuer, provider_subject)
    const linked = db
      .prepare(
        `SELECT id, user_id, display_name FROM oauth_identities
         WHERE provider = ? AND issuer = ? AND provider_subject = ?`
      )
      .get(identity.provider, identity.issuer, identity.subject) as
      | { id: string; user_id: string; display_name: string | null }
      | undefined;

    if (linked) {
      const existingUser = db
        .prepare("SELECT id, full_name, closed_at FROM users WHERE id = ?")
        .get(linked.user_id) as
        | { id: string; full_name: string; closed_at: string | null }
        | undefined;

      if (!existingUser || existingUser.closed_at) {
        throw new AuthError(
          "account_closed",
          "Esta conta WALK foi encerrada.",
          403
        );
      }

      db.prepare(
        `UPDATE oauth_identities
         SET last_login_at = ?,
             email = COALESCE(?, email),
             email_verified = CASE WHEN ? = 1 THEN 1 ELSE email_verified END,
             display_name = COALESCE(?, display_name)
         WHERE id = ?`
      ).run(
        nowIso,
        identity.email,
        identity.emailVerified ? 1 : 0,
        identity.fullName,
        linked.id
      );

      // Update generic fallback name if a real name is later provided
      if (
        identity.fullName &&
        existingUser.full_name === "Utilizador WALK"
      ) {
        db.prepare("UPDATE users SET full_name = ?, updated_at = ? WHERE id = ?").run(
          identity.fullName,
          nowIso,
          existingUser.id
        );
      }

      logSecurityEvent({
        userId: existingUser.id,
        eventType: `oauth_login_${identity.provider}`,
        severity: "info",
        summary: `Sessão iniciada com ${identity.provider === "google" ? "Google" : "Apple"}.`,
        ipAddress,
        userAgent,
      });

      const safeUser = getUserProfileById(existingUser.id);
      if (!safeUser) {
        throw new AuthError("user_not_found", "Utilizador não encontrado.", 404);
      }
      return { outcome: "authenticated", user: safeUser, isNewUser: false };
    }

    // 2. Check if an existing WALK user owns this email
    const normalizedEmail = identity.email?.trim().toLowerCase() ?? null;
    if (normalizedEmail) {
      const existingByEmail = db
        .prepare("SELECT id, email, closed_at FROM users WHERE email = ?")
        .get(normalizedEmail) as
        | { id: string; email: string; closed_at: string | null }
        | undefined;

      if (existingByEmail) {
        if (existingByEmail.closed_at) {
          throw new AuthError(
            "account_closed",
            "Esta conta WALK foi encerrada.",
            403
          );
        }

        // SECURITY RULE: NEVER auto-link an OAuth identity to an existing account solely by matching email.
        // Issue a single-use short-lived challenge requiring proof of control of the existing account.
        const linkId = generateId("olink");
        const rawChallengeNonce = generateOpaqueToken(24);
        const tokenHash = hashToken(`${linkId}:${rawChallengeNonce}`);
        const expMs = Date.now() + OAUTH_LINK_TTL_MS;
        const expiresIso = new Date(expMs).toISOString();

        db.prepare(
          `INSERT INTO oauth_pending_links (
            id, existing_user_id, provider, issuer, provider_subject,
            email, email_verified, is_private_email, display_name,
            token_hash, expires_at, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          linkId,
          existingByEmail.id,
          identity.provider,
          identity.issuer,
          identity.subject,
          normalizedEmail,
          identity.emailVerified ? 1 : 0,
          identity.isPrivateEmail ? 1 : 0,
          identity.fullName,
          tokenHash,
          expiresIso,
          nowIso
        );

        const sealedLinkToken = sealPendingLinkToken({
          linkId,
          existingUserId: existingByEmail.id,
          provider: identity.provider,
          issuer: identity.issuer,
          subject: identity.subject,
          email: normalizedEmail,
          emailVerified: identity.emailVerified,
          isPrivateEmail: identity.isPrivateEmail,
          displayName: identity.fullName ?? undefined,
          exp: expMs,
        });

        logSecurityEvent({
          userId: existingByEmail.id,
          eventType: "oauth_link_challenge_created",
          severity: "warning",
          summary: `Tentativa de associação de conta ${identity.provider === "google" ? "Google" : "Apple"} aguardando confirmação de palavra-passe.`,
          ipAddress,
          userAgent,
        });

        return {
          outcome: "link_required",
          sealedLinkToken,
          maskedEmail: maskEmailForDisplay(normalizedEmail),
          provider: identity.provider,
        };
      }
    }

    // 3. No matching linked identity and no matching email -> create a new WALK user safely
    const userId = generateId("usr");
    const effectiveEmail =
      normalizedEmail ??
      `${identity.provider}-${hashToken(`${identity.issuer}:${identity.subject}`).slice(0, 16)}@oauth.walk.invalid`;
    const initialFullName = deriveSafeInitialName(identity);

    // OAuth-created accounts still store a high-entropy random scrypt hash (never blank / never plaintext)
    const unusableRandomPasswordHash = hashPassword(generateOpaqueToken(32));

    db.prepare(
      `INSERT INTO users (
        id, email, password_hash, email_verified, full_name, avatar_url,
        country, display_currency, onboarding_step, onboarding_completed,
        verification_status, terms_accepted_at, privacy_accepted_at,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'Portugal', 'EUR', 1, 0, 'demo_only', ?, ?, ?, ?)`
    ).run(
      userId,
      effectiveEmail,
      unusableRandomPasswordHash,
      identity.emailVerified && normalizedEmail ? 1 : 0,
      initialFullName,
      identity.avatarUrl,
      nowIso,
      nowIso,
      nowIso,
      nowIso
    );

    // Create 4 standard zero-balance multi-currency wallets matching registerUser
    const currencies = ["EUR", "USD", "GBP", "MZN"] as const;
    const accStmt = db.prepare(
      `INSERT INTO accounts (id, user_id, currency, account_number, status, is_primary, created_at)
       VALUES (?, ?, ?, ?, 'active', ?, ?)`
    );
    for (const currency of currencies) {
      accStmt.run(
        generateId("acc"),
        userId,
        currency,
        buildAccountNumber(currency),
        currency === "EUR" ? 1 : 0,
        nowIso
      );
    }

    // Persist stable OAuth identity mapping
    db.prepare(
      `INSERT INTO oauth_identities (
        id, user_id, provider, issuer, provider_subject,
        email, email_verified, is_private_email, display_name,
        created_at, last_login_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      generateId("oid"),
      userId,
      identity.provider,
      identity.issuer,
      identity.subject,
      normalizedEmail,
      identity.emailVerified ? 1 : 0,
      identity.isPrivateEmail ? 1 : 0,
      identity.fullName,
      nowIso,
      nowIso
    );

    db.prepare(
      `INSERT INTO notifications (id, user_id, category, title, body, action_href, created_at)
       VALUES (?, ?, 'security', ?, ?, '/onboarding', ?)`
    ).run(
      generateId("ntf"),
      userId,
      `Bem-vindo à WALK, ${initialFullName.split(" ")[0]}!`,
      `Conta criada com ${identity.provider === "google" ? "Google" : "Apple"}. As tuas 4 carteiras (EUR, USD, GBP, MZN) estão prontas a 0,00.`,
      nowIso
    );

    logSecurityEvent({
      userId,
      eventType: `oauth_register_${identity.provider}`,
      severity: "info",
      summary: `Conta criada via ${identity.provider === "google" ? "Google" : "Apple"}${identity.isPrivateEmail ? " (email privado Apple)" : ""}.`,
      ipAddress,
      userAgent,
    });

    logAuditEvent({
      userId,
      action: `auth.oauth_register.${identity.provider}`,
      entityType: "user",
      entityId: userId,
      status: "success",
      details: `Registo concluído via ${identity.provider} (sub estável).`,
    });

    const safeUser = getUserProfileById(userId);
    if (!safeUser) {
      throw new AuthError("user_creation_failed", "Não foi possível criar a conta.", 500);
    }
    return { outcome: "authenticated", user: safeUser, isNewUser: true };
  });
}

/**
 * Confirms an OAuth account link challenge by verifying the user's existing WALK password.
 * Preserves the user's existing profile, wallets, cards, and complete transaction history.
 */
export function confirmPendingOAuthLink(params: {
  sealedLinkToken: string;
  password: string;
  ipAddress: string;
  userAgent: string;
}): { user: UserProfile; provider: OAuthProvider } {
  const payload = unsealPendingLinkToken(params.sealedLinkToken);
  if (!payload) {
    throw new AuthError(
      "link_expired",
      "O pedido de associação expirou ou é inválido. Inicia sessão novamente.",
      400
    );
  }

  const nowIso = new Date().toISOString();

  return runInTransaction((db) => {
    const pending = db
      .prepare(
        `SELECT id, existing_user_id, provider, issuer, provider_subject,
                email, email_verified, is_private_email, display_name,
                expires_at, used_at
         FROM oauth_pending_links
         WHERE id = ?`
      )
      .get(payload.linkId) as
      | {
          id: string;
          existing_user_id: string;
          provider: OAuthProvider;
          issuer: string;
          provider_subject: string;
          email: string;
          email_verified: number;
          is_private_email: number;
          display_name: string | null;
          expires_at: string;
          used_at: string | null;
        }
      | undefined;

    if (
      !pending ||
      pending.used_at ||
      pending.expires_at < nowIso ||
      pending.existing_user_id !== payload.existingUserId
    ) {
      throw new AuthError(
        "link_expired",
        "O pedido de associação expirou ou já foi utilizado.",
        400
      );
    }

    const userRow = db
      .prepare("SELECT id, password_hash, closed_at FROM users WHERE id = ?")
      .get(pending.existing_user_id) as
      | { id: string; password_hash: string; closed_at: string | null }
      | undefined;

    if (!userRow || userRow.closed_at) {
      throw new AuthError("account_closed", "Esta conta WALK não está disponível.", 403);
    }

    if (!verifyPassword(params.password, userRow.password_hash)) {
      logSecurityEvent({
        userId: userRow.id,
        eventType: "oauth_link_failed_password",
        severity: "warning",
        summary: `Palavra-passe incorreta ao tentar associar conta ${pending.provider === "google" ? "Google" : "Apple"}.`,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
      });
      throw new AuthError(
        "invalid_credentials",
        "A palavra-passe da conta WALK está incorreta.",
        401
      );
    }

    // Consume link challenge atomically (single use)
    const consumeRes = db
      .prepare("UPDATE oauth_pending_links SET used_at = ? WHERE id = ? AND used_at IS NULL")
      .run(nowIso, pending.id);

    if (Number(consumeRes.changes) === 0) {
      throw new AuthError(
        "link_already_used",
        "Este pedido de associação já foi utilizado.",
        400
      );
    }

    // Ensure this external identity isn't already linked to another user
    const existingLink = db
      .prepare(
        `SELECT user_id FROM oauth_identities
         WHERE provider = ? AND issuer = ? AND provider_subject = ?`
      )
      .get(pending.provider, pending.issuer, pending.provider_subject) as
      | { user_id: string }
      | undefined;

    if (existingLink && existingLink.user_id !== userRow.id) {
      throw new AuthError(
        "identity_already_linked",
        "Esta identidade externa já está associada a outra conta.",
        409
      );
    }

    if (!existingLink) {
      db.prepare(
        `INSERT INTO oauth_identities (
          id, user_id, provider, issuer, provider_subject,
          email, email_verified, is_private_email, display_name,
          created_at, last_login_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        generateId("oid"),
        userRow.id,
        pending.provider,
        pending.issuer,
        pending.provider_subject,
        pending.email,
        pending.email_verified,
        pending.is_private_email,
        pending.display_name,
        nowIso,
        nowIso
      );
    }

    logSecurityEvent({
      userId: userRow.id,
      eventType: `oauth_account_linked_${pending.provider}`,
      severity: "info",
      summary: `Conta ${pending.provider === "google" ? "Google" : "Apple"} associada após confirmação de palavra-passe.`,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });

    logAuditEvent({
      userId: userRow.id,
      action: `auth.oauth_link.${pending.provider}`,
      entityType: "user",
      entityId: userRow.id,
      status: "success",
      details: `Identidade ${pending.provider} associada com prova de controlo da conta existente.`,
    });

    const safeUser = getUserProfileById(userRow.id);
    if (!safeUser) {
      throw new AuthError("user_not_found", "Utilizador não encontrado.", 404);
    }
    return { user: safeUser, provider: pending.provider };
  });
}

export function listLinkedOAuthProviders(userId: string): Array<{
  provider: OAuthProvider;
  email: string | null;
  isPrivateEmail: boolean;
  createdAt: string;
  lastLoginAt: string;
}> {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT provider, email, is_private_email, created_at, last_login_at
       FROM oauth_identities WHERE user_id = ? ORDER BY created_at ASC`
    )
    .all(userId);

  return rows.map((row) => ({
    provider: String(row.provider) as OAuthProvider,
    email: row.email ? String(row.email) : null,
    isPrivateEmail: Boolean(row.is_private_email),
    createdAt: String(row.created_at),
    lastLoginAt: String(row.last_login_at),
  }));
}

export function mapOAuthErrorToCode(err: unknown): string {
  if (err instanceof OidcVerificationError) {
    return err.code;
  }
  if (err instanceof AuthError) {
    return err.code;
  }
  return "provider_error";
}
