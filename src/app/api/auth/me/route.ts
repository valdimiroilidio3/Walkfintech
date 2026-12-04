import { NextRequest, NextResponse } from "next/server";
import { extractSessionToken, jsonError } from "@/lib/api-helpers";
import { listLinkedOAuthProviders } from "@/lib/services/oauth.service";
import { sessionIdentity } from "@/lib/services/identity.service";

export async function GET(request: NextRequest) {
  const ctx = await sessionIdentity(extractSessionToken(request));
  if (!ctx) {
    return jsonError("Sessão expirada ou inexistente. Inicia sessão novamente.", 401, {
      code: "SESSION_EXPIRED",
    });
  }

  return NextResponse.json(
    {
      user: ctx.user,
      sessionId: ctx.sessionId,
      linkedProviders: listLinkedOAuthProviders(ctx.user.id),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
