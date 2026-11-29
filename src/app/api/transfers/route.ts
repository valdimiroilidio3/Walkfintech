import { NextRequest, NextResponse } from "next/server";
import {
  guardCsrfAndRateLimit,
  jsonError,
  requireAuth,
} from "@/lib/api-helpers";
import { createTransfer } from "@/lib/services/transfer.service";
import { transferCreateSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "transfer_create", 20, 60_000);
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = transferCreateSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Dados de transferência inválidos.",
        400
      );
    }

    const idempotencyKey = request.headers.get("idempotency-key");
    const result = createTransfer({
      userId: auth.user.id,
      ...parsed.data,
      idempotencyKey,
    });

    const status = result.uncertainTimeout ? 202 : 200;
    return NextResponse.json({ result }, { status });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Erro ao processar transferência.",
      400
    );
  }
}
