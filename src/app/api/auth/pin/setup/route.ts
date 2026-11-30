import { NextRequest, NextResponse } from "next/server";
import {
  extractQuickAccessToken,
  getClientMeta,
  guardCsrfAndRateLimit,
  jsonError,
  requireAuth,
  setQuickAccessCookie,
} from "@/lib/api-helpers";
import { PinError, setupDevicePin } from "@/lib/services/pin.service";
import { pinSetupSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "auth_pin_setup", 10, 60_000);
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = pinSetupSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "PIN inválido.",
        400
      );
    }

    const { ipAddress, userAgent } = getClientMeta(request);
    const existingDeviceToken = extractQuickAccessToken(request);

    const created = setupDevicePin({
      userId: auth.user.id,
      pin: parsed.data.pin,
      existingDeviceToken,
      ipAddress,
      userAgent,
    });

    const response = NextResponse.json(
      {
        ok: true,
        hasPin: true,
        credentialId: created.credentialId,
      },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );
    setQuickAccessCookie(response, created.rawDeviceToken, created.expiresAt, request);
    return response;
  } catch (err) {
    if (err instanceof PinError) {
      return jsonError(err.message, err.statusCode, { code: err.code });
    }
    return jsonError("Não foi possível configurar o PIN de acesso rápido.", 400);
  }
}
