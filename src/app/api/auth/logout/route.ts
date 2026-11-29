import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie, guardCsrfAndRateLimit } from "@/lib/api-helpers";
import {
  SESSION_COOKIE_NAME,
  revokeSessionByRawToken,
} from "@/lib/services/auth.service";

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "auth_logout", 30, 60_000);
  if (blocked) return blocked;

  const rawToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  revokeSessionByRawToken(rawToken);

  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response, request);
  return response;
}
