import { NextRequest, NextResponse } from "next/server";
import {
  guardRateLimitOnly,
  jsonError,
  requireIdentityAuth,
} from "@/lib/api-helpers";
import { getTransactionDetailForStore } from "@/lib/services/ledger.service";

const VALID_TX_ID_RE = /^[a-zA-Z0-9_-]{2,128}$/;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const blocked = guardRateLimitOnly(request, "tx_detail", 90, 60_000);
  if (blocked) return blocked;

  const auth = await requireIdentityAuth(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const normalizedId = typeof id === "string" ? id.trim() : "";

  if (!VALID_TX_ID_RE.test(normalizedId)) {
    return jsonError("Identificador de movimento inválido.", 400, {
      code: "INVALID_TRANSACTION_ID",
    });
  }

  const detail = await getTransactionDetailForStore(auth.user.id, normalizedId);
  if (!detail) {
    return jsonError("Movimento não encontrado.", 404, {
      code: "TRANSACTION_NOT_FOUND",
    });
  }

  return NextResponse.json(detail, {
    status: 200,
    headers: {
      "Cache-Control": "private, no-store",
    },
  });
}
