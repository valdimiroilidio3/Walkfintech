import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { guardRateLimitOnly, jsonError } from "@/lib/api-helpers";
import { AuthError } from "@/lib/services/auth.service";
import { verifyKycWebhookSignature } from "@/lib/services/kyc-provider.service";
import { processVerifiedKycWebhook } from "@/lib/services/kyc.service";

const webhookPayloadSchema = z.object({
  eventId: z.string().trim().min(6).max(128),
  provider: z.string().trim().min(2).max(64),
  userId: z.string().trim().min(4).max(64),
  providerCaseId: z.string().trim().max(128).optional(),
  decision: z.enum([
    "verified",
    "requires_correction",
    "rejected",
    "pending_review",
  ]),
  correctionReason: z.string().trim().max(300).optional(),
  correctionFields: z.array(z.string().trim().max(40)).max(6).optional(),
  requireProofOfAddress: z.boolean().optional(),
});

/**
 * Server-to-server authenticated webhook endpoint for external KYC provider decisions.
 * Enforces:
 * 1. Rate limiting
 * 2. HMAC-SHA256 signature verification (`x-walk-kyc-signature`)
 * 3. Fresh timestamp window (`x-walk-kyc-timestamp`, <= 5 min)
 * 4. Anti-replay via persisted `kyc_webhook_events(event_id)`
 */
export async function POST(request: NextRequest) {
  const limited = guardRateLimitOnly(request, "kyc_webhook", 60, 60_000);
  if (limited) return limited;

  const rawBody = await request.text();
  const sigCheck = verifyKycWebhookSignature({
    signatureHeader: request.headers.get("x-walk-kyc-signature"),
    timestampHeader: request.headers.get("x-walk-kyc-timestamp"),
    rawBody,
  });

  if (!sigCheck.valid) {
    return jsonError(sigCheck.reason, sigCheck.status, { code: sigCheck.code });
  }

  let jsonPayload: unknown;
  try {
    jsonPayload = JSON.parse(rawBody);
  } catch {
    return jsonError("Corpo JSON do webhook inválido.", 400);
  }

  const parsed = webhookPayloadSchema.safeParse(jsonPayload);
  if (!parsed.success) {
    return jsonError("Esquema de evento webhook inválido.", 400, {
      issues: parsed.error.issues,
    });
  }

  try {
    const result = processVerifiedKycWebhook(parsed.data, rawBody);
    if (result.duplicate) {
      return NextResponse.json(
        {
          received: true,
          duplicate: true,
          message: "Evento webhook já processado anteriormente.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        received: true,
        duplicate: false,
        kycStatus: result.kycProfile.kycStatus,
        onboardingStage: result.kycProfile.onboardingStage,
      },
      { status: 200 }
    );
  } catch (err) {
    if (err instanceof AuthError) {
      return jsonError(err.message, err.statusCode, { code: err.code });
    }
    return jsonError("Erro interno ao processar webhook KYC.", 500);
  }
}
