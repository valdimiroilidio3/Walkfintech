import { NextRequest, NextResponse } from "next/server";
import { jsonError, requireAuth } from "@/lib/api-helpers";
import { getTransactionDetailWithLedger } from "@/lib/services/ledger.service";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const detail = getTransactionDetailWithLedger(auth.user.id, id);
  if (!detail) {
    return jsonError("Movimento não encontrado.", 404);
  }
  return NextResponse.json(detail);
}
