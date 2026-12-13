import { NextRequest, NextResponse } from "next/server";
import { extractSessionToken, jsonError } from "@/lib/api-helpers";
import { listLinkedOAuthProviders } from "@/lib/services/oauth.service";
import { postgresStoreIsActive } from "@/lib/db/postgres-store";
import { queryPostgres } from "@/lib/db/postgres";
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
      linkedProviders: postgresStoreIsActive()
        ? (await queryPostgres<{ provider: string; email: string | null }>(
            "SELECT provider,email FROM oauth_identities WHERE user_id=$1",
            [ctx.user.id]
          )).rows.map((row) => ({ provider: row.provider, email: row.email }))
        : listLinkedOAuthProviders(ctx.user.id),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
