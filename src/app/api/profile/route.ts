import { NextRequest, NextResponse } from "next/server";
import {
  clearSessionCookie,
  getClientMeta,
  guardCsrfAndRateLimit,
  jsonError,
  requireAuth,
} from "@/lib/api-helpers";
import {
  closeUserAccount,
  listUserSessions,
  listWebAuthnCredentials,
} from "@/lib/services/auth.service";
import { getUserAccounts } from "@/lib/services/ledger.service";
import { updateUserProfile } from "@/lib/services/user.service";
import { closeAccountSchema, profileUpdateSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const sessions = listUserSessions(auth.user.id, auth.sessionId);
  const passkeys = listWebAuthnCredentials(auth.user.id);
  const accounts = getUserAccounts(auth.user.id);

  return NextResponse.json({
    user: auth.user,
    summary: {
      activeSessionsCount: sessions.length,
      passkeysCount: passkeys.length,
      accountsCount: accounts.length,
    },
  });
}

export async function PATCH(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "profile_update", 30, 60_000);
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = profileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || "form");
        if (!fieldErrors[key]) {
          fieldErrors[key] = issue.message;
        }
      }
      return jsonError(
        parsed.error.issues[0]?.message || "Dados de perfil inválidos.",
        400,
        { fieldErrors }
      );
    }

    const user = updateUserProfile(auth.user.id, parsed.data);
    return NextResponse.json({ user });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Erro ao atualizar perfil.",
      400
    );
  }
}

export async function DELETE(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "profile_close", 5, 60_000);
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = closeAccountSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message ||
          "Confirmação inválida para encerrar a conta.",
        400
      );
    }

    const { ipAddress, userAgent } = getClientMeta(request);
    const result = closeUserAccount({
      userId: auth.user.id,
      currentPassword: parsed.data.currentPassword,
      ipAddress,
      userAgent,
    });

    const response = NextResponse.json({
      closed: true,
      closedAt: result.closedAt,
      message: "A tua conta WALK foi encerrada e todas as sessões foram revogadas.",
    });
    clearSessionCookie(response, request);
    return response;
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Não foi possível encerrar a conta.",
      400
    );
  }
}
