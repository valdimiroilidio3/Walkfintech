import { NextRequest, NextResponse } from "next/server";
import { jsonError, requireIdentityAuth } from "@/lib/api-helpers";
import { resolvePostgresConnectionString } from "@/lib/db/postgres";
import { getAccountsForUser } from "@/lib/services/accounts.service";
import { getDashboardAnalytics } from "@/lib/services/finance.service";
import { getUserAccountsPg } from "@/lib/services/ledger-pg.service";
import { currencySchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const auth = await requireIdentityAuth(request);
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

    // Accounts come from whichever store holds the identity; the rest of the
    // analytics still reads SQLite until the ledger is ported.
    const accounts = resolvePostgresConnectionString().url
      ? await getUserAccountsPg(auth.user.id)
      : await getAccountsForUser(auth.user.id);
    const analytics = getDashboardAnalytics(
      auth.user.id,
      displayCurrency,
      days,
      accounts,
      auth.user
    );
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
