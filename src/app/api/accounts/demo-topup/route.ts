import { NextRequest, NextResponse } from "next/server";
import {
  guardCsrfAndRateLimit,
  jsonError,
  requireIdentityAuth,
} from "@/lib/api-helpers";
import { resolvePostgresConnectionString } from "@/lib/db/postgres";
import { creditSyntheticDemoFunds } from "@/lib/services/ledger.service";
import { creditSyntheticDemoFundsPg } from "@/lib/services/ledger-pg.service";
import { currencySchema } from "@/lib/validation";
import { z } from "zod";

const topupSchema = z.object({
  currency: currencySchema,
  amountMinor: z.number().int().positive().max(9_900_000_000),
  note: z.string().trim().max(120).optional(),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
});

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "demo_topup", 15, 60_000);
  if (blocked) return blocked;

  const auth = await requireIdentityAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = topupSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Dados inválidos.", 400);
    }

    const headerKey = request.headers.get("idempotency-key")?.trim() || undefined;
    const idempotencyKey = parsed.data.idempotencyKey || headerKey;

    const tx = resolvePostgresConnectionString().url
      ? await creditSyntheticDemoFundsPg({
          userId: auth.user.id,
          currency: parsed.data.currency,
          amountMinor: parsed.data.amountMinor,
          note: parsed.data.note,
          idempotencyKey,
        })
      : creditSyntheticDemoFunds({
          userId: auth.user.id,
          currency: parsed.data.currency,
          amountMinor: parsed.data.amountMinor,
          note: parsed.data.note,
          idempotencyKey,
        });

    return NextResponse.json(
      { transaction: tx },
      {
        status: 201,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, private",
        },
      }
    );
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Erro ao creditar fundos de demonstração.",
      400
    );
  }
}
