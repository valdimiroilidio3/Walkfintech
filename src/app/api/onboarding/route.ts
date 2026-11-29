import { NextRequest, NextResponse } from "next/server";
import {
  guardCsrfAndRateLimit,
  jsonError,
  requireAuth,
} from "@/lib/api-helpers";
import { updateOnboardingProgress } from "@/lib/services/auth.service";
import { creditSyntheticDemoFunds, getUserAccounts } from "@/lib/services/ledger.service";
import { onboardingUpdateSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "onboarding", 25, 60_000);
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = onboardingUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Dados inválidos.", 400);
    }

    const updated = updateOnboardingProgress(auth.user.id, parsed.data);

    // Optional explicit opt-in during final onboarding step to credit synthetic demo funds
    if (parsed.data.complete && parsed.data.seedDemoFunds) {
      const accounts = getUserAccounts(auth.user.id);
      const hasAnyBalance = accounts.some((a) => a.balanceMinor > 0);
      if (!hasAnyBalance) {
        creditSyntheticDemoFunds({
          userId: auth.user.id,
          currency: updated.displayCurrency,
          amountMinor: updated.displayCurrency === "MZN" ? 7500000 : 150000,
          note: "Dotação inicial opcional de demonstração escolhida no onboarding.",
        });
      }
    }

    return NextResponse.json({ user: updated });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Erro ao guardar progresso do onboarding.",
      400
    );
  }
}
