import { NextRequest, NextResponse } from "next/server";
import {
  getClientMeta,
  guardCsrfAndRateLimit,
  jsonError,
} from "@/lib/api-helpers";
import { createPasswordReset } from "@/lib/services/auth.service";
import { sendPasswordResetMessage } from "@/lib/services/email.service";
import { resolveOAuthOrigin } from "@/lib/services/oauth.service";
import { forgotPasswordSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "auth_forgot", 8, 60_000);
  if (blocked) return blocked;

  try {
    const body = await request.json();
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "E-mail inválido.", 400);
    }

    const { ipAddress, userAgent } = getClientMeta(request);
    const { devResetToken, recipientName } = createPasswordReset(
      parsed.data.email,
      ipAddress,
      userAgent
    );

    if (devResetToken) {
      await sendPasswordResetMessage({
        to: parsed.data.email,
        fullName: recipientName || "Cliente WALK",
        rawToken: devResetToken,
        origin: resolveOAuthOrigin(request),
      });
    }

    return NextResponse.json({
      message:
        "Se existir uma conta associada a este e-mail, enviámos instruções de recuperação.",
      devResetToken:
        process.env.WALK_MODE !== "production" ? devResetToken : undefined,
    });
  } catch {
    return jsonError("Erro ao processar pedido de recuperação.", 500);
  }
}
