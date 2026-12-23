import { NextRequest, NextResponse } from "next/server";
import { resolvePostgresConnectionString } from "@/lib/db/postgres";
import {
  guardCsrfAndRateLimit,
  jsonError,
  requireIdentityAuth,
} from "@/lib/api-helpers";
import { executeFxQuote } from "@/lib/services/fx.service";
import { executeFxQuotePg } from "@/lib/services/fx-pg.service";
import { fxExecuteSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "fx_execute", 20, 60_000);
  if (blocked) return blocked;

  const auth = await requireIdentityAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = fxExecuteSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Cotação inválida.", 400);
    }

    const idempotencyKey = request.headers.get("idempotency-key");
    const usePg =
      Boolean(resolvePostgresConnectionString()) &&
      !auth.user.email.endsWith("@walk.demo");
    const result = usePg
      ? await executeFxQuotePg({
          userId: auth.user.id,
          quoteId: parsed.data.quoteId,
          idempotencyKey,
        })
      : executeFxQuote({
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
