import { NextRequest, NextResponse } from "next/server";
import {
  clearSessionCookie,
  extractQuickAccessToken,
  extractSessionToken,
  guardCsrfAndRateLimit,
  jsonError,
  requireAuth,
} from "@/lib/api-helpers";
import { revokeSessionByRawToken } from "@/lib/services/auth.service";
import { getQuickAccessContext } from "@/lib/services/pin.service";

/**
 * Locks the current session genuinely on the server by revoking `walk_session`
 * while preserving the device-bound `walk_quick_access` PIN credential so
 * the user must unlock via `/pin` (or password login) to re-enter `/app`.
 */
export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "auth_pin_lock", 20, 60_000);
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const quickCtx = getQuickAccessContext(extractQuickAccessToken(request));
  if (!quickCtx || quickCtx.userId !== auth.user.id) {
    return jsonError(
      "Configura primeiro um PIN de 4 dígitos neste dispositivo antes de bloquear a sessão.",
      400
    );
  }

  revokeSessionByRawToken(extractSessionToken(request));

  const response = NextResponse.json(
    { locked: true, redirectTo: "/pin" },
    { headers: { "Cache-Control": "no-store" } }
  );
  clearSessionCookie(response, request);
  return response;
}
