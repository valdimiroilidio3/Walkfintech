import { NextRequest, NextResponse } from "next/server";
import {
  clearSessionCookie,
  extractSessionToken,
  guardCsrfAndRateLimit,
} from "@/lib/api-helpers";
import { resolvePostgresConnectionString } from "@/lib/db/postgres";
import { revokeSessionByRawTokenPg } from "@/lib/services/auth-pg.service";
import { revokeIdentitySession } from "@/lib/services/identity.service";

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "auth_logout", 30, 60_000);
  if (blocked) return blocked;

  const rawToken = extractSessionToken(request);
  if (resolvePostgresConnectionString().url) {
    await revokeSessionByRawTokenPg(rawToken);
  } else {
    await revokeIdentitySession(rawToken);
  }

  const response = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } }
  );
  clearSessionCookie(response, request);
  return response;
}
