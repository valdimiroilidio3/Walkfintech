import { NextRequest, NextResponse } from "next/server";
import {
  getClientMeta,
  guardCsrfAndRateLimit,
  jsonError,
} from "@/lib/api-helpers";
import {
  executePasswordReset,
  logSecurityEvent,
} from "@/lib/services/auth.service";
import { sendPasswordChangedNotification } from "@/lib/services/email.service";
import { resetPasswordSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "auth_reset", 10, 60_000);
  if (blocked) return blocked;

  try {
    const body = await request.json();
    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Dados inválidos.", 400);
    }

    const { ipAddress, userAgent } = getClientMeta(request);
    const updated = executePasswordReset(
      parsed.data.token,
      parsed.data.newPassword,
      ipAddress,
      userAgent
    );

    if (updated.email) {
      const dispatch = await sendPasswordChangedNotification({
        to: updated.email,
        fullName: updated.fullName,
        source: "password_reset",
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
      message: "Palavra-passe redefinida com sucesso. Inicia sessão novamente.",
    });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Erro ao redefinir palavra-passe.",
      400
    );
  }
}
