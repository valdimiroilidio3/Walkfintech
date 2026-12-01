import crypto from "node:crypto";
import type { CurrencyCode } from "../types";

export type ProviderEnvironment = "demo" | "sandbox" | "live";

export interface ProviderTransferRequest {
  idempotencyKey: string;
  amountMinor: number;
  currency: CurrencyCode;
  beneficiaryName: string;
  beneficiaryIban?: string;
  reference: string;
}

export interface ProviderTransferResponse {
  providerName: string;
  providerReference: string;
  status: "pending" | "completed" | "failed";
  environment: ProviderEnvironment;
}

export interface PaymentProviderAdapter {
  readonly providerName: string;
  createTransfer(req: ProviderTransferRequest): Promise<ProviderTransferResponse>;
  getTransferStatus(providerReference: string): Promise<ProviderTransferResponse>;
  verifyWebhookSignature(payload: string, signatureHeader: string, secret: string): boolean;
}

export function resolveProviderEnvironment(): ProviderEnvironment {
  const raw = process.env.WALK_PAYMENT_ENV?.trim().toLowerCase();
  if (raw === "sandbox") return "sandbox";
  if (raw === "live") {
    throw new Error("LIVE_PAYMENTS_BLOCKED: Real-money production transfers are not authorized.");
  }
  return "demo";
}

export function verifyHmacSha256WebhookSignature(
  payload: string,
  signatureHex: string,
  secret: string
): boolean {
  if (!payload || !signatureHex || !secret) return false;
  const expected = crypto.createHmac("sha256", secret).update(payload, "utf8").digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signatureHex.trim(), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
