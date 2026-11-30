import { NextRequest, NextResponse } from "next/server";
import {
  getClientMeta,
  guardCsrfAndRateLimit,
  jsonError,
  requireAuth,
} from "@/lib/api-helpers";
import {
  changeUserPassword,
  logSecurityEvent,
} from "@/lib/services/auth.service";
import { sendPasswordChangedNotification } from "@/lib/services/email.service";
import { changePasswordSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "auth_change_pw", 10, 60_000);
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Dados inválidos.", 400);
    }

    const { ipAddress, userAgent } = getClientMeta(request);
    const updated = changeUserPassword({
      userId: auth.user.id,
      currentPassword: parsed.data.currentPassword,
      newPassword: parsed.data.newPassword,
      currentSessionId: auth.sessionId,
      ipAddress,
      userAgent,
    });

    if (updated.email) {
      const dispatch = await sendPasswordChangedNotification({
        to: updated.email,
        fullName: updated.fullName,
        source: "password_change",
        changedAtIso: updated.changedAt,
        origin: request.nextUrl.origin,
        idempotencyKey: `walk-pw-changed:${updated.userId}:${updated.changedAt}`,
      });
      if (dispatch.status === "failed") {
        logSecurityEvent({
          userId: updated.userId,
          eventType: "password_changed_email_failed",
          severity: "warning",
          summary: `Falha operacional ao submeter aviso de alteração de palavra-passe (${dispatch.errorCode || "provider_error"}).`,
          ipAddress,
          userAgent,
        });
      }
    }

    return NextResponse.json({
      message: "Palavra-passe atualizada e restantes sessões encerradas.",
    });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Erro ao alterar palavra-passe.",
      400
    );
  }
}
