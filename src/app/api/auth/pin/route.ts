import { NextRequest, NextResponse } from "next/server";
import {
  clearQuickAccessCookie,
  extractQuickAccessToken,
  getClientMeta,
  guardCsrfAndRateLimit,
  requireAuth,
} from "@/lib/api-helpers";
import {
  revokeAllUserPins,
  revokeQuickAccessByToken,
} from "@/lib/services/pin.service";

export async function DELETE(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "auth_pin_revoke", 15, 60_000);
  if (blocked) return blocked;

  const { ipAddress, userAgent } = getClientMeta(request);
  const { searchParams } = new URL(request.url);
  const scope = searchParams.get("scope");

  if (scope === "all") {
    const auth = requireAuth(request);
    if (!auth.ok) return auth.response;

    const revokedCount = revokeAllUserPins(
      auth.user.id,
      ipAddress,
      userAgent,
      "PIN de acesso rápido removido em todos os dispositivos pelo utilizador."
    );
    const response = NextResponse.json(
      { revoked: true, revokedCount },
      { headers: { "Cache-Control": "no-store" } }
    );
    clearQuickAccessCookie(response, request);
    return response;
  }

  const rawDeviceToken = extractQuickAccessToken(request);
  revokeQuickAccessByToken(rawDeviceToken, ipAddress, userAgent);

  const response = NextResponse.json(
    { revoked: true },
    { headers: { "Cache-Control": "no-store" } }
  );
  clearQuickAccessCookie(response, request);
  return response;
}
