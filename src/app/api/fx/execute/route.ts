import { NextRequest, NextResponse } from "next/server";
import {
  guardCsrfAndRateLimit,
  jsonError,
  requireAuth,
} from "@/lib/api-helpers";
import { executeFxQuote } from "@/lib/services/fx.service";
import { fxExecuteSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "fx_execute", 20, 60_000);
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = fxExecuteSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Cotação inválida.", 400);
    }

    const idempotencyKey = request.headers.get("idempotency-key");
    const result = executeFxQuote({
      userId: auth.user.id,
      quoteId: parsed.data.quoteId,
      idempotencyKey,
    });

    return NextResponse.json({ result });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Falha ao executar conversão.",
      400
    );
  }
}
