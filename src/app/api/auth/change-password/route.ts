import { NextRequest, NextResponse } from "next/server";
import {
  getClientMeta,
  guardCsrfAndRateLimit,
  jsonError,
  requireAuth,
} from "@/lib/api-helpers";
import { changeUserPassword } from "@/lib/services/auth.service";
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
    changeUserPassword({
      userId: auth.user.id,
      currentPassword: parsed.data.currentPassword,
      newPassword: parsed.data.newPassword,
      currentSessionId: auth.sessionId,
      ipAddress,
      userAgent,
    });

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
