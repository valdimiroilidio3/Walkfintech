import { NextRequest, NextResponse } from "next/server";
import { guardCsrfAndRateLimit, jsonError } from "@/lib/api-helpers";
import { verifyEmailByToken } from "@/lib/services/auth.service";

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "auth_verify_email", 15, 60_000);
  if (blocked) return blocked;

  try {
    const body = (await request.json()) as { token?: string };
    if (!body.token || typeof body.token !== "string") {
      return jsonError("Token de verificação em falta.", 400);
    }
    const res = verifyEmailByToken(body.token);
    return NextResponse.json(res);
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Falha na verificação de e-mail.",
      400
    );
  }
}
