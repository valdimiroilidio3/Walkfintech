import { NextRequest, NextResponse } from "next/server";
import { resolvePostgresConnectionString } from "@/lib/db/postgres";
import { jsonError, requireIdentityAuth } from "@/lib/api-helpers";
import { AuthError } from "@/lib/services/auth.service";
import { getKycStatusForUser } from "@/lib/services/kyc.service";
import { getKycStatusForUserPg } from "@/lib/services/kyc-pg.service";

export async function GET(request: NextRequest) {
  const auth = await requireIdentityAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const usePg =
      Boolean(resolvePostgresConnectionString()) &&
      !auth.user.email.endsWith("@walk.demo");
    const data = usePg
      ? await getKycStatusForUserPg(auth.user.id)
      : getKycStatusForUser(auth.user.id);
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
