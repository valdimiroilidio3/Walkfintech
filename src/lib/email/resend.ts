import { Resend } from "resend";

export type EmailDispatchStatus = "accepted" | "failed" | "unconfigured";

export type EmailDispatchErrorCode =
  | "not_configured"
  | "invalid_app_url"
  | "invalid_recipient"
  | "provider_rejected"
  | "rate_limited"
  | "network_error";

export interface EmailDispatchResult {
  /** Distinguishes provider acceptance from failure or missing configuration (never claims confirmed inbox delivery). */
  status: EmailDispatchStatus;
  /** True only when Resend accepted the send request and returned a message ID. */
  accepted: boolean;
  /** Backwards-compatible alias mirroring `accepted`. */
  delivered: boolean;
  provider: "resend" | "unconfigured";
  messageId?: string;
  errorCode?: EmailDispatchErrorCode;
}

export class ResendConfigError extends Error {
  readonly code:
    | "browser_context"
    | "missing_api_key"
    | "missing_from_email"
    | "invalid_from_email"
    | "invalid_app_url";

  constructor(
    code:
      | "browser_context"
      | "missing_api_key"
      | "missing_from_email"
      | "invalid_from_email"
      | "invalid_app_url",
    message: string
  ) {
    super(message);
    this.name = "ResendConfigError";
    this.code = code;
  }
}

export class ResendSendError extends Error {
  readonly code: EmailDispatchErrorCode;
  readonly statusCode?: number;

  constructor(
    code: EmailDispatchErrorCode,
    message: string,
    statusCode?: number
  ) {
    super(message);
    this.name = "ResendSendError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface ResendClientLike {
  emails: {
    send(
      payload: {
        from: string;
        to: string | string[];
        subject: string;
        html: string;
        text: string;
        tags?: Array<{ name: string; value: string }>;
      },
      options?: { idempotencyKey?: string }
    ): Promise<{
      data: { id: string } | null;
      error: {
        name?: string;
        message?: string;
        statusCode?: number | null;
      } | null;
    }>;
  };
}

export interface ResolvedResendConfig {
  apiKey: string;
  fromEmail: string;
}

const CONTROL_OR_HEADER_BREAK = /[\r\n\u0000-\u001F\u007F]/;
const SIMPLE_EMAIL_REGEX = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/;
const NAMED_SENDER_REGEX =
  /^[^<>\r\n]{1,100}<\s*([^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,})\s*>$/;

let cachedClient: { apiKey: string; client: ResendClientLike } | null = null;
let testClientFactory: ((apiKey: string) => ResendClientLike) | null = null;

function assertServerContext(): void {
  if (typeof window !== "undefined") {
    throw new ResendConfigError(
      "browser_context",
      "O módulo Resend só pode ser executado no servidor."
    );
  }
}

function isPlaceholderValue(value: string | undefined): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  const lower = trimmed.toLowerCase();
  return (
    lower.startsWith("re_your_") ||
    lower.includes("replace-with") ||
    lower.includes("your-verified-domain") ||
    lower.includes("your_") ||
    lower === "changeme"
  );
}

export function isValidSenderAddress(sender: string): boolean {
  const trimmed = sender.trim();
  if (!trimmed || trimmed.length > 180) return false;
  if (CONTROL_OR_HEADER_BREAK.test(trimmed)) return false;
  if (isPlaceholderValue(trimmed)) return false;

  if (SIMPLE_EMAIL_REGEX.test(trimmed)) {
    return true;
  }
  const named = NAMED_SENDER_REGEX.exec(trimmed);
  return Boolean(named?.[1] && SIMPLE_EMAIL_REGEX.test(named[1]));
}

export function isValidRecipientEmail(email: string): boolean {
  const trimmed = email.trim();
  if (!trimmed || trimmed.length > 254) return false;
  if (CONTROL_OR_HEADER_BREAK.test(trimmed)) return false;
  return SIMPLE_EMAIL_REGEX.test(trimmed);
}

/**
 * Resolves `RESEND_API_KEY` and `RESEND_FROM_EMAIL` (with backwards-compatible fallback to `EMAIL_FROM`).
 * Never invents a sender address and never returns secret values to callers outside server email dispatch.
 */
export function getResendConfig(): ResolvedResendConfig | null {
  assertServerContext();

  const rawApiKey = process.env.RESEND_API_KEY?.trim();
  const rawFrom =
    process.env.RESEND_FROM_EMAIL?.trim() || process.env.EMAIL_FROM?.trim();

  if (isPlaceholderValue(rawApiKey) || !rawApiKey || rawApiKey.length < 10) {
    return null;
  }
  if (!rawFrom || !isValidSenderAddress(rawFrom)) {
    return null;
  }

  return {
    apiKey: rawApiKey,
    fromEmail: rawFrom,
  };
}

export function assertResendConfig(): ResolvedResendConfig {
  assertServerContext();

  const rawApiKey = process.env.RESEND_API_KEY?.trim();
  if (isPlaceholderValue(rawApiKey) || !rawApiKey || rawApiKey.length < 10) {
    throw new ResendConfigError(
      "missing_api_key",
      "RESEND_API_KEY não está configurada no servidor."
    );
  }

  const rawFrom =
    process.env.RESEND_FROM_EMAIL?.trim() || process.env.EMAIL_FROM?.trim();
  if (!rawFrom || isPlaceholderValue(rawFrom)) {
    throw new ResendConfigError(
      "missing_from_email",
      "RESEND_FROM_EMAIL não está configurada no servidor."
    );
  }

  if (!isValidSenderAddress(rawFrom)) {
    throw new ResendConfigError(
      "invalid_from_email",
      "RESEND_FROM_EMAIL tem um formato inválido."
    );
  }

  return {
    apiKey: rawApiKey,
    fromEmail: rawFrom,
  };
}

export function isResendConfigured(): boolean {
  if (typeof window !== "undefined") return false;
  return getResendConfig() !== null;
}

export function isProductionRuntime(): boolean {
  return (
    process.env.WALK_MODE === "production" ||
    process.env.VERCEL_ENV === "production"
  );
}

export function isPublicDeploymentRuntime(): boolean {
  return (
    isProductionRuntime() ||
    process.env.VERCEL === "1" ||
    process.env.VERCEL_ENV === "preview"
  );
}

/**
 * Determines whether raw dev tokens (`devVerificationToken`, `devOtpCode`, `devResetToken`)
 * may be returned in API responses.
 * Strictly FALSE in production, in ALL Vercel deployments (including public Previews),
 * and whenever Resend is configured.
 */
export function shouldExposeDevAuthTokens(): boolean {
  if (isPublicDeploymentRuntime()) return false;
  if (process.env.NODE_ENV === "production") return false;
  if (isResendConfigured()) return false;
  return true;
}

function isLocalHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower === "localhost" ||
    lower === "127.0.0.1" ||
    lower === "::1" ||
    lower === "[::1]" ||
    lower === "0.0.0.0"
  );
}

function parseValidatedOrigin(
  rawUrl: string,
  requireHttps: boolean
): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.username || parsed.password) return null;
    if (requireHttps) {
      if (parsed.protocol !== "https:") return null;
      if (isLocalHostname(parsed.hostname)) return null;
    } else if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Resolves the canonical public application URL for verification and password-reset links.
 * - Uses `NEXT_PUBLIC_APP_URL` (or `WALK_APP_URL`) as primary source.
 * - In production, strictly enforces HTTPS and rejects localhost or arbitrary request origins.
 * - Never trusts unvalidated request Origin headers to build password-reset or verification links.
 */
export function getAuthorizedAppUrl(fallbackOrigin?: string): string {
  assertServerContext();

  const requireHttps = isProductionRuntime();
  const configuredPrimary =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || process.env.WALK_APP_URL?.trim();

  if (configuredPrimary) {
    const validConfigured = parseValidatedOrigin(configuredPrimary, requireHttps);
    if (!validConfigured) {
      throw new ResendConfigError(
        "invalid_app_url",
        requireHttps
          ? "NEXT_PUBLIC_APP_URL deve ser uma origem HTTPS válida em produção."
          : "NEXT_PUBLIC_APP_URL tem um formato inválido."
      );
    }
    return validConfigured;
  }

  // Trusted Vercel runtime environment variables (never user-supplied request headers)
  const vercelProdUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProdUrl) {
    const normalized = vercelProdUrl.startsWith("http")
      ? vercelProdUrl
      : `https://${vercelProdUrl}`;
    const valid = parseValidatedOrigin(normalized, requireHttps);
    if (valid) return valid;
  }

  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    const normalized = vercelUrl.startsWith("http")
      ? vercelUrl
      : `https://${vercelUrl}`;
    const valid = parseValidatedOrigin(normalized, requireHttps);
    if (valid) return valid;
  }

  // In production, refuse arbitrary origins when no canonical URL is configured
  if (requireHttps) {
    throw new ResendConfigError(
      "invalid_app_url",
      "NEXT_PUBLIC_APP_URL (HTTPS) é obrigatória em produção para gerar links seguros."
    );
  }

  // Local development / test: only accept localhost / 127.0.0.1 fallback origins
  if (fallbackOrigin) {
    const parsedFallback = parseValidatedOrigin(fallbackOrigin, false);
    if (parsedFallback) {
      try {
        const host = new URL(parsedFallback).hostname;
        if (isLocalHostname(host)) {
          return parsedFallback;
        }
      } catch {
        // fall through to localhost default
      }
    }
  }

  return "http://localhost:3000";
}

export function buildAuthorizedAppLink(
  pathname: string,
  params?: Record<string, string>,
  fallbackOrigin?: string
): string {
  const origin = getAuthorizedAppUrl(fallbackOrigin);
  const url = new URL(pathname, `${origin}/`);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

export function getResendClient(): ResendClientLike {
  const config = assertResendConfig();
  if (testClientFactory) {
    return testClientFactory(config.apiKey);
  }
  if (cachedClient && cachedClient.apiKey === config.apiKey) {
    return cachedClient.client;
  }
  const client = new Resend(config.apiKey) as unknown as ResendClientLike;
  cachedClient = { apiKey: config.apiKey, client };
  return client;
}

/**
 * Test-only hook to inject a mocked Resend client without sending real emails.
 */
export function setResendClientFactoryForTests(
  factory: ((apiKey: string) => ResendClientLike) | null
): void {
  testClientFactory = factory;
  cachedClient = null;
}

export async function sendEmailViaResend(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey?: string;
  tag?: string;
  clientOverride?: ResendClientLike;
}): Promise<EmailDispatchResult> {
  assertServerContext();

  const config = getResendConfig();
  if (!config) {
    return {
      status: "unconfigured",
      accepted: false,
      delivered: false,
      provider: "unconfigured",
      errorCode: "not_configured",
    };
  }

  if (!isValidRecipientEmail(params.to)) {
    return {
      status: "failed",
      accepted: false,
      delivered: false,
      provider: "resend",
      errorCode: "invalid_recipient",
    };
  }

  const client = params.clientOverride ?? getResendClient();

  try {
    const response = await client.emails.send(
      {
        from: config.fromEmail,
        to: [params.to.trim()],
        subject: params.subject,
        html: params.html,
        text: params.text,
        ...(params.tag
          ? { tags: [{ name: "category", value: params.tag }] }
          : {}),
      },
      params.idempotencyKey
        ? { idempotencyKey: params.idempotencyKey.slice(0, 256) }
        : undefined
    );

    if (response.error || !response.data?.id) {
      const statusCode = response.error?.statusCode ?? undefined;
      const errorCode: EmailDispatchErrorCode =
        statusCode === 429 ? "rate_limited" : "provider_rejected";
      return {
        status: "failed",
        accepted: false,
        delivered: false,
        provider: "resend",
        errorCode,
      };
    }

    return {
      status: "accepted",
      accepted: true,
      delivered: true,
      provider: "resend",
      messageId: response.data.id,
    };
  } catch {
    return {
      status: "failed",
      accepted: false,
      delivered: false,
      provider: "resend",
      errorCode: "network_error",
    };
  }
}
