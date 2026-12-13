import { NextRequest, NextResponse } from "next/server";
import {
  clearSessionCookie,
  getClientMeta,
  guardCsrfAndRateLimit,
  jsonError,
  requireIdentityAuth,
} from "@/lib/api-helpers";
import {
  closeUserAccount,
  listWebAuthnCredentials,
} from "@/lib/services/auth.service";
import { getAccountsForUser } from "@/lib/services/accounts.service";
import { listIdentitySessions } from "@/lib/services/identity.service";
import { updateUserProfile } from "@/lib/services/user.service";
import { closeAccountSchema, profileUpdateSchema } from "@/lib/validation";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const auth = await requireIdentityAuth(request);
  if (!auth.ok) return auth.response;

  const sessions = await listIdentitySessions(auth.user.id, auth.sessionId);
  const passkeys = listWebAuthnCredentials(auth.user.id);
  const accounts = await getAccountsForUser(auth.user.id);

  return NextResponse.json(
    {
      user: auth.user,
      summary: {
        activeSessionsCount: sessions.length,
        passkeysCount: passkeys.length,
        accountsCount: accounts.length,
      },
    },
    { headers: NO_STORE_HEADERS }
  );
}

export async function PATCH(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "profile_update", 30, 60_000);
  if (blocked) return blocked;

  const auth = await requireIdentityAuth(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Corpo do pedido inválido (JSON malformado).", 400);
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return jsonError("O pedido deve conter um objeto JSON válido.", 400);
  }

  try {
    const parsed = profileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      let firstMessage = "Dados de perfil inválidos.";

      for (const issue of parsed.error.issues) {
        if (issue.code === "unrecognized_keys" && issue.keys.length > 0) {
          const msg = `Campo(s) protegido(s) ou não editável(eis) através do perfil: ${issue.keys.join(", ")}.`;
          for (const key of issue.keys) {
            fieldErrors[key] = "Este campo não pode ser alterado através do perfil.";
          }
          firstMessage = msg;
          continue;
        }

        const key = String(issue.path[0] || "form");
        if (!fieldErrors[key]) {
          fieldErrors[key] = issue.message;
        }
        if (firstMessage === "Dados de perfil inválidos." && issue.message) {
          firstMessage = issue.message;
        }
      }

      return jsonError(firstMessage, 400, { fieldErrors });
    }

    const user = updateUserProfile(auth.user.id, parsed.data);
    return NextResponse.json({ user }, { headers: NO_STORE_HEADERS });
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

  const auth = await requireIdentityAuth(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Corpo do pedido inválido (JSON malformado).", 400);
  }

  try {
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

    const response = NextResponse.json(
      {
        closed: true,
        closedAt: result.closedAt,
        message:
          "A tua conta WALK foi encerrada e todas as sessões foram revogadas.",
      },
      { headers: NO_STORE_HEADERS }
    );
    clearSessionCookie(response, request);
    return response;
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Não foi possível encerrar a conta.",
      400
    );
  }
}
