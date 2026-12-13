import { NextRequest, NextResponse } from "next/server";
import {
  clearQuickAccessCookie,
  extractQuickAccessToken,
  getClientMeta,
  guardCsrfAndRateLimit,
  isIframeBearerFallbackEnabled,
  jsonError,
  revokeExistingRequestSession,
  setSessionCookie,
} from "@/lib/api-helpers";
import { PinError, verifyDevicePin } from "@/lib/services/pin.service";
import { pinVerifySchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "auth_pin_verify", 15, 60_000);
  if (blocked) return blocked;

  try {
    const body = await request.json();
    const parsed = pinVerifySchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Introduz um PIN válido de 4 dígitos.",
        400
      );
    }

    const rawDeviceToken = extractQuickAccessToken(request);
    const { ipAddress, userAgent } = getClientMeta(request);

    const result = verifyDevicePin({
      rawDeviceToken,
      pin: parsed.data.pin,
      ipAddress,
      userAgent,
    });

    await revokeExistingRequestSession(request);

    const allowFallback =
      Boolean(body?.iframeFallback) && isIframeBearerFallbackEnabled();

    const response = NextResponse.json(
      {
        user: result.user,
        ...(allowFallback ? { fallbackSessionToken: result.sessionToken } : {}),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
    setSessionCookie(response, result.sessionToken, result.expiresAt, request);
    return response;
  } catch (err) {
    if (err instanceof PinError) {
      const response = jsonError(err.message, err.statusCode, {
        code: err.code,
        remainingAttempts: err.meta?.remainingAttempts,
        retryAfterSeconds: err.meta?.retryAfterSeconds,
        lockedUntil: err.meta?.lockedUntil,
        revoked: err.meta?.revoked ?? false,
      });
      if (err.meta?.retryAfterSeconds && err.meta.retryAfterSeconds > 0) {
        response.headers.set("Retry-After", String(err.meta.retryAfterSeconds));
      }
      if (err.meta?.revoked) {
        clearQuickAccessCookie(response, request);
      }
      return response;
    }
    return jsonError("Não foi possível validar o PIN.", 401);
  }
}
