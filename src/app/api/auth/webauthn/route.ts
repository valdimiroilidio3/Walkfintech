import { NextRequest, NextResponse } from "next/server";
import {
  getClientMeta,
  guardCsrfAndRateLimit,
  jsonError,
  requireAuth,
} from "@/lib/api-helpers";
import {
  deleteWebAuthnCredential,
  issueWebAuthnChallenge,
  listWebAuthnCredentials,
  saveWebAuthnCredential,
} from "@/lib/services/auth.service";

export async function GET(request: NextRequest) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  if (searchParams.get("action") === "challenge") {
    const { challenge, expiresAt } = issueWebAuthnChallenge(
      auth.user.id,
      "registration"
    );
    return NextResponse.json({
      challenge,
      expiresAt,
      user: {
        id: auth.user.id,
        email: auth.user.email,
        fullName: auth.user.fullName,
      },
    });
  }

  const credentials = listWebAuthnCredentials(auth.user.id);
  return NextResponse.json({ credentials });
}

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "webauthn_reg", 10, 60_000);
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      challenge?: string;
      credentialId?: string;
      publicKeyB64?: string;
      label?: string;
    };

    if (!body.challenge || !body.credentialId || !body.publicKeyB64) {
      return jsonError("Payload de credencial WebAuthn incompleto.", 400);
    }

    const { ipAddress, userAgent } = getClientMeta(request);
    const saved = saveWebAuthnCredential({
      userId: auth.user.id,
      challenge: body.challenge,
      credentialId: body.credentialId,
      publicKeyB64: body.publicKeyB64,
      label: body.label?.trim() || "Passkey do dispositivo",
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ credential: saved }, { status: 201 });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Erro ao registar passkey.",
      400
    );
  }
}

export async function DELETE(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "webauthn_del", 10, 60_000);
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return jsonError("ID da passkey obrigatório.", 400);

  const { ipAddress, userAgent } = getClientMeta(request);
  const removed = deleteWebAuthnCredential(auth.user.id, id, ipAddress, userAgent);
  if (!removed) return jsonError("Passkey não encontrada.", 404);
  return NextResponse.json({ removed: true });
}
