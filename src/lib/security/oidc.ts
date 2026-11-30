import crypto from "node:crypto";
import { getSessionSigningSecret } from "./crypto";

export type OAuthProvider = "google" | "apple";

export interface OAuthTransactionPayload {
  provider: OAuthProvider;
  state: string;
  nonce: string;
  codeVerifier?: string;
  nextPath: string;
  exp: number;
}

export interface SignedLinkTokenPayload {
  linkId: string;
  existingUserId: string;
  provider: OAuthProvider;
  issuer: string;
  subject: string;
  email: string;
  emailVerified: boolean;
  isPrivateEmail: boolean;
  displayName?: string;
  exp: number;
}

export interface JsonWebKeyWithKid extends crypto.JsonWebKey {
  kid?: string;
  use?: string;
  alg?: string;
  kty: string;
}

export interface JwksResponse {
  keys: JsonWebKeyWithKid[];
}

export interface VerifiedIdTokenClaims {
  iss: string;
  sub: string;
  aud: string | string[];
  exp: number;
  iat?: number;
  nonce?: string;
  email?: string;
  email_verified?: boolean | string;
  is_private_email?: boolean | string;
  name?: string;
  given_name?: string;
  family_name?: string;
  picture?: string;
  azp?: string;
}

export class OidcVerificationError extends Error {
  constructor(
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = "OidcVerificationError";
  }
}

export function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input;
  return buf.toString("base64url");
}

export function base64UrlDecode(input: string): Buffer {
  return Buffer.from(input, "base64url");
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Generates an RFC 7636 PKCE verifier and S256 challenge.
 */
export function generatePkcePair(): { codeVerifier: string; codeChallenge: string } {
  const codeVerifier = crypto.randomBytes(32).toString("base64url");
  const codeChallenge = crypto
    .createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");
  return { codeVerifier, codeChallenge };
}

export function generateOAuthNonceOrState(): string {
  return crypto.randomBytes(32).toString("base64url");
}

function deriveAesKey(purpose: string): Buffer {
  return crypto
    .createHash("sha256")
    .update(`${purpose}:${getSessionSigningSecret()}`)
    .digest();
}

/**
 * Encrypts and authenticates an OAuth transaction payload with AES-256-GCM
 * so state, nonce, and PKCE verifier stay server-sealed inside an HttpOnly cookie.
 */
export function sealOAuthTransaction(payload: OAuthTransactionPayload): string {
  const key = deriveAesKey("walk-oauth-tx-v1");
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), "utf8");
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1.${iv.toString("base64url")}.${ciphertext.toString("base64url")}.${tag.toString("base64url")}`;
}

export function unsealOAuthTransaction(
  sealed: string | undefined | null,
  nowMs = Date.now()
): OAuthTransactionPayload | null {
  if (!sealed) return null;
  const parts = sealed.split(".");
  if (parts.length !== 4 || parts[0] !== "v1") return null;

  try {
    const key = deriveAesKey("walk-oauth-tx-v1");
    const iv = base64UrlDecode(parts[1]);
    const ciphertext = base64UrlDecode(parts[2]);
    const tag = base64UrlDecode(parts[3]);
    if (iv.length !== 12 || tag.length !== 16) return null;

    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    const parsed = JSON.parse(plaintext.toString("utf8")) as OAuthTransactionPayload;

    if (
      !parsed ||
      (parsed.provider !== "google" && parsed.provider !== "apple") ||
      typeof parsed.state !== "string" ||
      typeof parsed.nonce !== "string" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }

    if (parsed.exp <= nowMs) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

/**
 * Encrypts a short-lived pending account-link challenge inside an HttpOnly cookie.
 */
export function sealPendingLinkToken(payload: SignedLinkTokenPayload): string {
  const key = deriveAesKey("walk-oauth-link-v1");
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), "utf8");
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1.${iv.toString("base64url")}.${ciphertext.toString("base64url")}.${tag.toString("base64url")}`;
}

export function unsealPendingLinkToken(
  sealed: string | undefined | null,
  nowMs = Date.now()
): SignedLinkTokenPayload | null {
  if (!sealed) return null;
  const parts = sealed.split(".");
  if (parts.length !== 4 || parts[0] !== "v1") return null;

  try {
    const key = deriveAesKey("walk-oauth-link-v1");
    const iv = base64UrlDecode(parts[1]);
    const ciphertext = base64UrlDecode(parts[2]);
    const tag = base64UrlDecode(parts[3]);
    if (iv.length !== 12 || tag.length !== 16) return null;

    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    const parsed = JSON.parse(plaintext.toString("utf8")) as SignedLinkTokenPayload;

    if (
      !parsed ||
      typeof parsed.linkId !== "string" ||
      typeof parsed.existingUserId !== "string" ||
      (parsed.provider !== "google" && parsed.provider !== "apple") ||
      typeof parsed.issuer !== "string" ||
      typeof parsed.subject !== "string" ||
      typeof parsed.email !== "string" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }

    if (parsed.exp <= nowMs) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

interface CachedJwks {
  keys: JsonWebKeyWithKid[];
  expiresAt: number;
}

const jwksCache = new Map<string, CachedJwks>();
const JWKS_TTL_MS = 15 * 60 * 1000;

export function clearJwksCacheForTests(): void {
  jwksCache.clear();
}

async function fetchJwksKeys(
  jwksUri: string,
  forceRefresh: boolean,
  fetchImpl: typeof fetch
): Promise<JsonWebKeyWithKid[]> {
  const now = Date.now();
  const cached = jwksCache.get(jwksUri);
  if (!forceRefresh && cached && cached.expiresAt > now) {
    return cached.keys;
  }

  const res = await fetchImpl(jwksUri, {
    method: "GET",
    headers: { Accept: "application/json" },
    cache: "no-store",
  });

  if (!res.ok) {
    throw new OidcVerificationError(
      "jwks_fetch_failed",
      `Falha ao obter chaves públicas JWKS (${res.status}).`
    );
  }

  const data = (await res.json()) as Partial<JwksResponse>;
  if (!Array.isArray(data.keys) || data.keys.length === 0) {
    throw new OidcVerificationError(
      "jwks_invalid",
      "Conjunto JWKS vazio ou inválido."
    );
  }

  jwksCache.set(jwksUri, {
    keys: data.keys,
    expiresAt: now + JWKS_TTL_MS,
  });

  return data.keys;
}

function verifyJwtSignatureWithJwk(
  alg: string,
  signingInput: string,
  signature: Buffer,
  jwk: JsonWebKeyWithKid
): boolean {
  const publicKey = crypto.createPublicKey({ key: jwk, format: "jwk" });
  const data = Buffer.from(signingInput, "utf8");

  if (alg === "RS256") {
    return crypto.verify("sha256", data, publicKey, signature);
  }

  if (alg === "ES256") {
    return crypto.verify(
      "sha256",
      data,
      { key: publicKey, dsaEncoding: "ieee-p1363" },
      signature
    );
  }

  return false;
}

export interface VerifyOidcIdTokenParams {
  idToken: string;
  expectedIssuers: string[];
  expectedAudience: string;
  expectedNonce: string;
  jwksUri: string;
  nowMs?: number;
  clockSkewSeconds?: number;
  jwksOverride?: JsonWebKeyWithKid[];
  fetchImpl?: typeof fetch;
}

/**
 * Cryptographically verifies an OpenID Connect ID Token (Google RS256 or Apple RS256/ES256):
 * - Validates JWT structure and permitted asymmetric algorithm (RS256 / ES256 only)
 * - Resolves signing key by `kid` from provider JWKS (with automatic key-rotation refresh)
 * - Verifies cryptographic signature
 * - Verifies `iss`, `aud` (+ `azp`), `exp`, `iat`, non-empty `sub`, and `nonce`
 */
export async function verifyOidcIdToken(
  params: VerifyOidcIdTokenParams
): Promise<VerifiedIdTokenClaims> {
  const {
    idToken,
    expectedIssuers,
    expectedAudience,
    expectedNonce,
    jwksUri,
    nowMs = Date.now(),
    clockSkewSeconds = 60,
    jwksOverride,
    fetchImpl = fetch,
  } = params;

  const segments = idToken.split(".");
  if (segments.length !== 3) {
    throw new OidcVerificationError("invalid_token", "Formato de ID Token inválido.");
  }

  const [headerB64, payloadB64, sigB64] = segments;
  let header: { alg?: string; kid?: string; typ?: string };
  let claims: VerifiedIdTokenClaims;

  try {
    header = JSON.parse(base64UrlDecode(headerB64).toString("utf8")) as {
      alg?: string;
      kid?: string;
      typ?: string;
    };
    claims = JSON.parse(
      base64UrlDecode(payloadB64).toString("utf8")
    ) as VerifiedIdTokenClaims;
  } catch {
    throw new OidcVerificationError("invalid_token", "Não foi possível descodificar o ID Token.");
  }

  if (header.alg !== "RS256" && header.alg !== "ES256") {
    throw new OidcVerificationError(
      "unsupported_alg",
      `Algoritmo de assinatura não permitido: ${String(header.alg)}.`
    );
  }

  const signature = base64UrlDecode(sigB64);
  const signingInput = `${headerB64}.${payloadB64}`;

  const resolveMatchingKeys = async (forceRefresh: boolean): Promise<JsonWebKeyWithKid[]> => {
    const keys = jwksOverride ?? (await fetchJwksKeys(jwksUri, forceRefresh, fetchImpl));
    if (header.kid) {
      return keys.filter((k) => k.kid === header.kid);
    }
    return keys;
  };

  let candidates = await resolveMatchingKeys(false);
  if (candidates.length === 0 && !jwksOverride) {
    // Handle key rotation by refreshing JWKS once
    candidates = await resolveMatchingKeys(true);
  }

  if (candidates.length === 0) {
    throw new OidcVerificationError(
      "unknown_kid",
      "Chave pública correspondente ao ID Token não encontrada."
    );
  }

  let signatureValid = false;
  for (const jwk of candidates) {
    try {
      if (verifyJwtSignatureWithJwk(header.alg, signingInput, signature, jwk)) {
        signatureValid = true;
        break;
      }
    } catch {
      // try next candidate
    }
  }

  if (!signatureValid) {
    throw new OidcVerificationError(
      "invalid_signature",
      "Assinatura criptográfica do ID Token inválida."
    );
  }

  // Verify issuer
  if (!claims.iss || !expectedIssuers.includes(claims.iss)) {
    throw new OidcVerificationError("invalid_issuer", "Emissor (iss) do ID Token inválido.");
  }

  // Verify audience
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!audiences.includes(expectedAudience)) {
    throw new OidcVerificationError(
      "invalid_audience",
      "Audiência (aud) do ID Token não corresponde a esta aplicação."
    );
  }
  if (Array.isArray(claims.aud) && claims.aud.length > 1 && claims.azp !== expectedAudience) {
    throw new OidcVerificationError(
      "invalid_azp",
      "Parte autorizada (azp) do ID Token inválida."
    );
  }

  // Verify subject
  if (typeof claims.sub !== "string" || claims.sub.trim().length === 0) {
    throw new OidcVerificationError("missing_sub", "Identificador de sujeito (sub) em falta.");
  }

  // Verify expiration & issued-at
  const nowSec = Math.floor(nowMs / 1000);
  if (typeof claims.exp !== "number" || claims.exp + clockSkewSeconds < nowSec) {
    throw new OidcVerificationError("token_expired", "O ID Token expirou.");
  }
  if (typeof claims.iat === "number" && claims.iat - clockSkewSeconds > nowSec) {
    throw new OidcVerificationError("invalid_iat", "Timestamp iat do ID Token está no futuro.");
  }

  // Verify nonce strictly
  if (
    typeof claims.nonce !== "string" ||
    !timingSafeStringEqual(claims.nonce, expectedNonce)
  ) {
    throw new OidcVerificationError("invalid_nonce", "Nonce do ID Token inválido.");
  }

  return claims;
}

/**
 * Generates an Apple Sign In ES256 client_secret JWT dynamically using Team ID,
 * Key ID, Services ID (Client ID), and the .p8 EC private key.
 * Valid for 5 minutes (Apple allows up to 6 months; short-lived secrets reduce exposure).
 */
export function generateAppleClientSecret(params: {
  teamId: string;
  clientId: string;
  keyId: string;
  privateKeyPem: string;
  nowSec?: number;
}): string {
  const nowSec = params.nowSec ?? Math.floor(Date.now() / 1000);
  const normalizedPem = params.privateKeyPem.replace(/\\n/g, "\n").trim();

  const header = {
    alg: "ES256",
    kid: params.keyId,
    typ: "JWT",
  };

  const payload = {
    iss: params.teamId,
    iat: nowSec,
    exp: nowSec + 300,
    aud: "https://appleid.apple.com",
    sub: params.clientId,
  };

  const headerB64 = base64UrlEncode(JSON.stringify(header));
  const payloadB64 = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${headerB64}.${payloadB64}`;

  const signature = crypto.sign(
    "sha256",
    Buffer.from(signingInput, "utf8"),
    {
      key: normalizedPem,
      dsaEncoding: "ieee-p1363",
    }
  );

  return `${signingInput}.${base64UrlEncode(signature)}`;
}

export function normalizeBooleanClaim(value: boolean | string | undefined): boolean {
  return value === true || value === "true";
}
