import { NextRequest, NextResponse } from "next/server";
import {
  extractQuickAccessToken,
  extractSessionToken,
} from "@/lib/api-helpers";
import { getSessionByRawToken } from "@/lib/services/auth.service";
import {
  getQuickAccessContext,
  getUserPinSummary,
} from "@/lib/services/pin.service";

export async function GET(request: NextRequest) {
  const rawDeviceToken = extractQuickAccessToken(request);
  const quickCtx = getQuickAccessContext(rawDeviceToken);

  const rawSession = extractSessionToken(request);
  const authCtx = getSessionByRawToken(rawSession);
  const userSummary = authCtx ? getUserPinSummary(authCtx.user.id) : null;

  return NextResponse.json(
    {
      available: Boolean(quickCtx),
      firstName: quickCtx?.firstName ?? null,
      maskedEmail: quickCtx?.maskedEmail ?? null,
      avatarUrl: quickCtx?.avatarUrl ?? null,
      hasBiometricCredential: quickCtx?.hasBiometricCredential ?? false,
      remainingAttempts: quickCtx?.remainingAttempts ?? 0,
      lockedUntil: quickCtx?.lockedUntil ?? null,
      retryAfterSeconds: quickCtx?.retryAfterSeconds ?? 0,
      devicePinBoundToCurrentUser: Boolean(
        authCtx && quickCtx && quickCtx.userId === authCtx.user.id
      ),
      activeDeviceCount: userSummary?.activeDeviceCount ?? 0,
      lastUsedAt: userSummary?.lastUsedAt ?? null,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
