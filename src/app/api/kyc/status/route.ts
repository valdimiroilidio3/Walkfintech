import { NextRequest, NextResponse } from "next/server";
import { jsonError, requireAuth } from "@/lib/api-helpers";
import { AuthError } from "@/lib/services/auth.service";
import { getKycStatusForUser } from "@/lib/services/kyc.service";

export async function GET(request: NextRequest) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const data = getKycStatusForUser(auth.user.id);
    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return jsonError(err.message, err.statusCode, { code: err.code });
    }
    return jsonError("Não foi possível carregar o estado de verificação.", 500);
  }
}
