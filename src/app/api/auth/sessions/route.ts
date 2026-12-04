import { NextRequest, NextResponse } from "next/server";
import {
  extractSessionToken,
  getClientMeta,
  guardCsrfAndRateLimit,
  jsonError,
} from "@/lib/api-helpers";
import {
  listIdentitySessions,
  revokeIdentityOtherSessions,
  revokeIdentitySessionById,
  sessionIdentity,
} from "@/lib/services/identity.service";

async function resolveSession(request: NextRequest) {
  const ctx = await sessionIdentity(extractSessionToken(request));
  if (!ctx) {
    return {
      ok: false as const,
      response: jsonError("Sessão expirada ou inexistente. Inicia sessão novamente.", 401, {
        code: "SESSION_EXPIRED",
      }),
    };
  }
  return { ok: true as const, ...ctx };
}

export async function GET(request: NextRequest) {
  const auth = await resolveSession(request);
  if (!auth.ok) return auth.response;

  const sessions = await listIdentitySessions(auth.user.id, auth.sessionId);
  return NextResponse.json({ sessions });
}

export async function DELETE(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "auth_sessions", 20, 60_000);
  if (blocked) return blocked;

  const auth = await resolveSession(request);
  if (!auth.ok) return auth.response;

  const { ipAddress, userAgent } = getClientMeta(request);
  const { searchParams } = new URL(request.url);
  const sessionId = searchParams.get("sessionId");
  const allOthers = searchParams.get("allOthers") === "true";

  if (allOthers) {
    const count = await revokeIdentityOtherSessions(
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

  const revoked = await revokeIdentitySessionById(
    auth.user.id,
    sessionId,
    ipAddress,
    userAgent
  );
  if (!revoked) {
    return jsonError("Sessão não encontrada.", 404);
  }

  return NextResponse.json({ revoked: true, sessionId });
}
