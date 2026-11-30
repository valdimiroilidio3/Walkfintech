import { NextRequest, NextResponse } from "next/server";
import {
  getClientMeta,
  guardCsrfAndRateLimit,
  jsonError,
  requireAuth,
} from "@/lib/api-helpers";
import { AuthError } from "@/lib/services/auth.service";
import { KycProviderError } from "@/lib/services/kyc-provider.service";
import { submitKycForReview } from "@/lib/services/kyc.service";

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "kyc_submit", 10, 60_000);
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const idempotencyKey = request.headers.get("idempotency-key");
    const { ipAddress, userAgent } = getClientMeta(request);

    const result = await submitKycForReview({
      userId: auth.user.id,
      idempotencyKey,
      ipAddress,
      userAgent,
    });

    return NextResponse.json(result.body, {
      status: result.statusCode,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    if (err instanceof KycProviderError) {
      return jsonError(err.message, err.statusCode, { code: err.code });
    }
    if (err instanceof AuthError) {
      return jsonError(err.message, err.statusCode, { code: err.code });
    }
    return jsonError(
      "Não foi possível submeter o pedido de verificação neste momento.",
      500
    );
  }
}
