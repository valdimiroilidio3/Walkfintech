import crypto from "node:crypto";
import type { KycProviderConfigStatus } from "../types";

export class KycProviderError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode = 502
  ) {
    super(message);
    this.name = "KycProviderError";
  }
}

function isRealSecret(val: string | undefined): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (
    lower.includes("replace-with") ||
    lower.includes("your_") ||
    lower.includes("your-") ||
    lower === "changeme"
  ) {
    return false;
  }
  return true;
}

export function getKycProviderConfigStatus(): KycProviderConfigStatus {
  const providerName = process.env.WALK_KYC_PROVIDER?.trim() || null;
  const apiKey = process.env.WALK_KYC_API_KEY;
  const apiBaseUrl = process.env.WALK_KYC_API_BASE_URL?.trim();
  const webhookSecret = process.env.WALK_KYC_WEBHOOK_SECRET;

  const configured =
    Boolean(providerName) &&
    isRealSecret(apiKey) &&
    Boolean(apiBaseUrl && /^https?:\/\//i.test(apiBaseUrl));
  const webhookConfigured = isRealSecret(webhookSecret);
  const biometricsEnabled =
    configured && process.env.WALK_KYC_BIOMETRICS_ENABLED === "true";

  return {
    configured,
    providerName: configured ? providerName : null,
    biometricsEnabled,
    webhookConfigured,
  };
}

export interface KycSubmissionPayload {
  userId: string;
  country: string;
  documentType: string;
  documentIds: string[];
  idempotencyKey: string;
}

export interface KycSubmissionResult {
  submittedToExternalProvider: boolean;
  providerName: string | null;
  providerCaseId: string | null;
}

/**
 * Dispatches a KYC verification case to the configured external provider with
 * strict timeout and idempotency header.
 * HONESTY RULE: If no external provider is configured, never simulates OCR,
 * liveness, or approval — returns `submittedToExternalProvider: false`.
 */
export async function submitCaseToExternalKycProvider(
  payload: KycSubmissionPayload,
  fetchImpl: typeof fetch = fetch
): Promise<KycSubmissionResult> {
  const status = getKycProviderConfigStatus();
  if (!status.configured) {
    return {
      submittedToExternalProvider: false,
      providerName: null,
      providerCaseId: null,
    };
  }

  const baseUrl = process.env.WALK_KYC_API_BASE_URL!.trim().replace(/\/+$/, "");
  const apiKey = process.env.WALK_KYC_API_KEY!.trim();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);

  try {
    const res = await fetchImpl(`${baseUrl}/cases`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": payload.idempotencyKey,
      },
      body: JSON.stringify({
        externalUserId: payload.userId,
        country: payload.country,
        documentType: payload.documentType,
        documentCount: payload.documentIds.length,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new KycProviderError(
        "kyc_provider_rejected",
        "O fornecedor de verificação de identidade recusou ou falhou ao receber o pedido. Tenta novamente em instantes.",
        502
      );
    }

    const data = (await res.json()) as { caseId?: string; id?: string };
    const caseId = data.caseId || data.id;
    if (!caseId) {
      throw new KycProviderError(
        "kyc_provider_invalid_response",
        "Resposta inválida do fornecedor de verificação de identidade.",
        502
      );
    }

    return {
      submittedToExternalProvider: true,
      providerName: status.providerName,
      providerCaseId: String(caseId),
    };
  } catch (err) {
    if (err instanceof KycProviderError) throw err;
    if (err instanceof Error && err.name === "AbortError") {
      throw new KycProviderError(
        "kyc_provider_timeout",
        "O fornecedor de verificação de identidade excedeu o tempo limite. O teu progresso está guardado — tenta novamente.",
        504
      );
    }
    throw new KycProviderError(
      "kyc_provider_unavailable",
      "Não foi possível contactar o fornecedor de verificação de identidade neste momento.",
      502
    );
  } finally {
    clearTimeout(timer);
  }
}

const WEBHOOK_MAX_AGE_SECONDS = 300; // 5 minutes anti-replay window

/**
 * Computes HMAC-SHA256 signature for WALK KYC webhooks: `v1=<hex>`.
 */
export function computeKycWebhookSignature(
  timestampSec: string,
  rawBody: string,
  secret: string
): string {
  const mac = crypto
    .createHmac("sha256", secret)
    .update(`${timestampSec}.${rawBody}`)
    .digest("hex");
  return `v1=${mac}`;
}

/**
 * Verifies incoming KYC provider webhook signature and timestamp freshness.
 */
export function verifyKycWebhookSignature(params: {
  signatureHeader: string | null;
  timestampHeader: string | null;
  rawBody: string;
  nowSec?: number;
}): { valid: true } | { valid: false; code: string; reason: string; status: number } {
  const secret = process.env.WALK_KYC_WEBHOOK_SECRET;
  if (!isRealSecret(secret)) {
    return {
      valid: false,
      code: "webhook_not_configured",
      reason: "Webhook KYC ainda não está configurado neste ambiente.",
      status: 503,
    };
  }

  if (!params.signatureHeader || !params.timestampHeader) {
    return {
      valid: false,
      code: "missing_signature",
      reason: "Cabeçalhos de assinatura do webhook em falta.",
      status: 401,
    };
  }

  const tsNum = Number(params.timestampHeader);
  const nowSec = params.nowSec ?? Math.floor(Date.now() / 1000);
  if (!Number.isFinite(tsNum) || Math.abs(nowSec - tsNum) > WEBHOOK_MAX_AGE_SECONDS) {
    return {
      valid: false,
      code: "stale_timestamp",
      reason: "Timestamp do webhook expirado ou fora da janela permitida.",
      status: 401,
    };
  }

  const expected = computeKycWebhookSignature(
    params.timestampHeader,
    params.rawBody,
    secret!.trim()
  );

  const bufActual = Buffer.from(params.signatureHeader.trim(), "utf8");
  const bufExpected = Buffer.from(expected, "utf8");
  if (
    bufActual.length !== bufExpected.length ||
    !crypto.timingSafeEqual(bufActual, bufExpected)
  ) {
    return {
      valid: false,
      code: "invalid_signature",
      reason: "Assinatura criptográfica do webhook inválida.",
      status: 401,
    };
  }

  return { valid: true };
}
