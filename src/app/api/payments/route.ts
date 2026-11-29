import { NextRequest, NextResponse } from "next/server";
import {
  guardCsrfAndRateLimit,
  jsonError,
  requireAuth,
} from "@/lib/api-helpers";
import {
  createServicePayment,
  listScheduledPayments,
  lookupServicePaymentByIdempotencyKey,
} from "@/lib/services/transfer.service";
import { servicePaymentSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const idempotencyKey = searchParams.get("idempotencyKey")?.trim();
  if (idempotencyKey) {
    const result = lookupServicePaymentByIdempotencyKey(
      auth.user.id,
      idempotencyKey
    );
    return NextResponse.json({ found: Boolean(result), result });
  }

  const scheduled = listScheduledPayments(auth.user.id);
  return NextResponse.json({ scheduled });
}

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "payments_create", 20, 60_000);
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = servicePaymentSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Dados de pagamento inválidos.",
        400
      );
    }

    const idempotencyKey = request.headers.get("idempotency-key");
    const result = createServicePayment({
      userId: auth.user.id,
      ...parsed.data,
      idempotencyKey,
    });

    return NextResponse.json({ result }, { status: 201 });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Erro ao processar pagamento.",
      400
    );
  }
}
