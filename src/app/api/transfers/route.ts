import { NextRequest, NextResponse } from "next/server";
import {
  guardCsrfAndRateLimit,
  jsonError,
  requireIdentityAuth,
} from "@/lib/api-helpers";
import { resolvePostgresConnectionString } from "@/lib/db/postgres";
import {
  createTransfer,
  lookupTransferByIdempotencyKey,
} from "@/lib/services/transfer.service";
import {
  createTransferPg,
  lookupTransferByIdempotencyKeyPg,
} from "@/lib/services/transfer-pg.service";
import { transferCreateSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const auth = await requireIdentityAuth(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const idempotencyKey = searchParams.get("idempotencyKey")?.trim();
  if (!idempotencyKey) {
    return jsonError("Parâmetro idempotencyKey obrigatório.", 400);
  }

  const result = resolvePostgresConnectionString().url
    ? await lookupTransferByIdempotencyKeyPg(auth.user.id, idempotencyKey)
    : lookupTransferByIdempotencyKey(auth.user.id, idempotencyKey);
  if (!result) {
    return NextResponse.json({ found: false, result: null }, { status: 200 });
  }

  return NextResponse.json({ found: true, result }, { status: 200 });
}

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "transfer_create", 20, 60_000);
  if (blocked) return blocked;

  const auth = await requireIdentityAuth(request);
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
    const result = resolvePostgresConnectionString().url
      ? await createTransferPg({
          userId: auth.user.id,
          ...parsed.data,
          idempotencyKey,
        })
      : createTransfer({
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
