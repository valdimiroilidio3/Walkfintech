import { NextRequest, NextResponse } from "next/server";
import { resolvePostgresConnectionString } from "@/lib/db/postgres";
import {
  guardCsrfAndRateLimit,
  jsonError,
  requireIdentityAuth,
} from "@/lib/api-helpers";
import { calculateFxQuote } from "@/lib/fx-engine";
import {
  createPersistedFxQuote,
  getExchangeRate,
} from "@/lib/services/fx.service";
import { createPersistedFxQuotePg } from "@/lib/services/fx-pg.service";
import { fxQuoteRequestSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "fx_quote", 40, 60_000);
  if (blocked) return blocked;

  try {
    const body = await request.json();
    const parsed = fxQuoteRequestSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Parâmetros de cotação inválidos.",
        400
      );
    }

    const auth = await requireIdentityAuth(request);
    if (auth.ok) {
      const usePg =
        Boolean(resolvePostgresConnectionString()) &&
        !auth.user.email.endsWith("@walk.demo");
      const quote = usePg
        ? await createPersistedFxQuotePg({
            userId: auth.user.id,
            fromCurrency: parsed.data.fromCurrency,
            toCurrency: parsed.data.toCurrency,
            sourceAmountMinor: parsed.data.sourceAmountMinor,
          })
        : createPersistedFxQuote({
            userId: auth.user.id,
            fromCurrency: parsed.data.fromCurrency,
            toCurrency: parsed.data.toCurrency,
            sourceAmountMinor: parsed.data.sourceAmountMinor,
            simulateUnavailable: parsed.data.simulateUnavailable,
          });
      return NextResponse.json({ quote }, { status: 201 });
    }

    // Public simulator mode (non-persisted preview calculation only)
    if (parsed.data.simulateUnavailable) {
      return jsonError("Taxas temporariamente indisponíveis (simulação).", 503);
    }
    const rate = getExchangeRate(
      parsed.data.fromCurrency,
      parsed.data.toCurrency
    );
    if (!rate) return jsonError("Par de moedas não suportado.", 400);

    const preview = calculateFxQuote({
      fromCurrency: parsed.data.fromCurrency,
      toCurrency: parsed.data.toCurrency,
      sourceAmountMinor: parsed.data.sourceAmountMinor,
      rateRecord: rate,
    });
    return NextResponse.json({ preview });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Erro ao calcular cotação.",
      400
    );
  }
}
