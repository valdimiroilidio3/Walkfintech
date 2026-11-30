import { NextRequest, NextResponse } from "next/server";
import { jsonError, requireAuth } from "@/lib/api-helpers";
import { getDashboardAnalytics } from "@/lib/services/finance.service";
import { currencySchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const rawCurrency = searchParams.get("currency");
    const rawDays = Number(searchParams.get("days") || "30");
    const days = Number.isFinite(rawDays) ? Math.min(365, Math.max(7, rawDays)) : 30;

    let displayCurrency = auth.user.displayCurrency;
    if (rawCurrency) {
      const parsed = currencySchema.safeParse(rawCurrency);
      if (parsed.success) displayCurrency = parsed.data;
    }

    const analytics = getDashboardAnalytics(auth.user.id, displayCurrency, days);
    return NextResponse.json(
      {
        user: auth.user,
        analytics,
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, private",
          Pragma: "no-cache",
        },
      }
    );
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Falha ao carregar dados do dashboard.",
      500
    );
  }
}
