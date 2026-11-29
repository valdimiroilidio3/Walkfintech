import { NextRequest, NextResponse } from "next/server";
import {
  getClientMeta,
  guardCsrfAndRateLimit,
  jsonError,
} from "@/lib/api-helpers";
import { executePasswordReset } from "@/lib/services/auth.service";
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
    executePasswordReset(
      parsed.data.token,
      parsed.data.newPassword,
      ipAddress,
      userAgent
    );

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
