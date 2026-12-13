import { NextRequest, NextResponse } from "next/server";
import {
  extractQuickAccessToken,
  getClientMeta,
  guardCsrfAndRateLimit,
  isIframeBearerFallbackEnabled,
  jsonError,
  revokeExistingRequestSession,
  setSessionCookie,
} from "@/lib/api-helpers";
import {
  PinError,
  issueBiometricAuthChallenge,
  verifyBiometricAssertion,
} from "@/lib/services/pin.service";

function collectExpectedOrigins(request: NextRequest): string[] {
  const origins = new Set<string>();
  origins.add(request.nextUrl.origin);

  const originHeader = request.headers.get("origin");
  const hostHeader =
    request.headers.get("x-forwarded-host") || request.headers.get("host");
  const protoHeader =
    request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
    request.nextUrl.protocol.replace(":", "");

  if (hostHeader) {
    origins.add(`${protoHeader}://${hostHeader}`);
  }
  if (process.env.NEXT_PUBLIC_APP_URL) {
    try {
      origins.add(new URL(process.env.NEXT_PUBLIC_APP_URL).origin);
    } catch {
      // ignore invalid env URL
    }
  }
  // Only include incoming Origin header if it matches one of the server hosts above
  if (originHeader && origins.has(originHeader)) {
    origins.add(originHeader);
  }
  return Array.from(origins);
}

export async function GET(request: NextRequest) {
  try {
    const rawDeviceToken = extractQuickAccessToken(request);
    const issued = issueBiometricAuthChallenge(rawDeviceToken);
    return NextResponse.json(issued, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    if (err instanceof PinError) {
      return jsonError(err.message, err.statusCode, { code: err.code });
    }
    return jsonError("Autenticação biométrica indisponível.", 400);
  }
}

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "webauthn_auth", 15, 60_000);
  if (blocked) return blocked;

  try {
    const body = (await request.json()) as {
      credentialId?: string;
      clientDataJSON?: string;
      authenticatorData?: string;
      signature?: string;
      iframeFallback?: boolean;
    };

    if (
      !body.credentialId ||
      !body.clientDataJSON ||
      !body.authenticatorData ||
      !body.signature
    ) {
      return jsonError("Resposta biométrica WebAuthn incompleta.", 400);
    }

    const rawDeviceToken = extractQuickAccessToken(request);
    const { ipAddress, userAgent } = getClientMeta(request);

    const result = verifyBiometricAssertion({
      rawDeviceToken,
      credentialId: body.credentialId,
      clientDataJSONB64: body.clientDataJSON,
      authenticatorDataB64: body.authenticatorData,
      signatureB64: body.signature,
      expectedOrigins: collectExpectedOrigins(request),
      ipAddress,
      userAgent,
    });

    await revokeExistingRequestSession(request);

    const allowFallback =
      Boolean(body.iframeFallback) && isIframeBearerFallbackEnabled();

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
      return jsonError(err.message, err.statusCode, { code: err.code });
    }
    return jsonError("Falha na validação biométrica.", 401);
  }
}
