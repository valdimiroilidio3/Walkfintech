import { NextRequest, NextResponse } from "next/server";
import {
  getClientMeta,
  guardCsrfAndRateLimit,
  jsonError,
  requireAuth,
} from "@/lib/api-helpers";
import {
  listUserSessions,
  revokeAllOtherSessions,
  revokeUserSession,
} from "@/lib/services/auth.service";

export async function GET(request: NextRequest) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const sessions = listUserSessions(auth.user.id, auth.sessionId);
  return NextResponse.json({ sessions });
}

export async function DELETE(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "auth_sessions", 20, 60_000);
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const { ipAddress, userAgent } = getClientMeta(request);
  const { searchParams } = new URL(request.url);
  const sessionId = searchParams.get("sessionId");
  const allOthers = searchParams.get("allOthers") === "true";

  if (allOthers) {
    const count = revokeAllOtherSessions(
      auth.user.id,
      auth.sessionId,
      ipAddress,
      userAgent
    );
    return NextResponse.json({ revokedCount: count });
  }

  if (!sessionId) {
    return jsonError("Indica a sessão a encerrar.", 400);
  }

  const ok = revokeUserSession(auth.user.id, sessionId, ipAddress, userAgent);
  if (!ok) {
    return jsonError("Sessão não encontrada.", 404);
  }

  return NextResponse.json({ revoked: true, sessionId });
}
