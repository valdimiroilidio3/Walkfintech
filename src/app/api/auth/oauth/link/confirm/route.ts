import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  clearOAuthLinkCookie,
  getClientMeta,
  guardCsrfAndRateLimit,
  jsonError,
  revokeExistingRequestSession,
  setSessionCookie,
} from "@/lib/api-helpers";
import { AuthError, createSessionForUser } from "@/lib/services/auth.service";
import {
  confirmPendingOAuthLink,
  OAUTH_LINK_COOKIE_NAME,
} from "@/lib/services/oauth.service";

const confirmLinkSchema = z.object({
  password: z.string().min(1, "Introduz a palavra-passe da tua conta WALK."),
});

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(
    request,
    "oauth_link_confirm",
    8,
    60_000
  );
  if (blocked) return blocked;

  const sealedLinkToken = request.cookies.get(OAUTH_LINK_COOKIE_NAME)?.value;
  if (!sealedLinkToken) {
    return jsonError(
      "O pedido de associação expirou ou não foi encontrado. Inicia sessão novamente.",
      400
    );
  }

  try {
    const body = await request.json();
    const parsed = confirmLinkSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Introduz a tua palavra-passe.",
        400
      );
    }

    const { ipAddress, userAgent } = getClientMeta(request);
    const { user, provider } = confirmPendingOAuthLink({
      sealedLinkToken,
      password: parsed.data.password,
      ipAddress,
      userAgent,
    });

    // Strict session rotation on authentication
    await revokeExistingRequestSession(request);

    const session = createSessionForUser({
      userId: user.id,
      rememberMe: true,
      ipAddress,
      userAgent,
    });

    const response = NextResponse.json({
      user,
      linkedProvider: provider,
      message: `Conta ${provider === "google" ? "Google" : "Apple"} associada com sucesso.`,
    });
    clearOAuthLinkCookie(response, request);
    setSessionCookie(response, session.rawToken, session.expiresAt, request);
    return response;
  } catch (err) {
    if (err instanceof AuthError) {
      const response = jsonError(err.message, err.statusCode, { code: err.code });
      // Clear expired/consumed link cookies so user can restart cleanly
      if (err.code === "link_expired" || err.code === "link_already_used") {
        clearOAuthLinkCookie(response, request);
      }
      return response;
    }
    return jsonError("Não foi possível associar a conta neste momento.", 500);
  }
}
