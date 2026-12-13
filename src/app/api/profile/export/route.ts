import { NextRequest, NextResponse } from "next/server";
import { requireIdentityAuth } from "@/lib/api-helpers";
import { listUserCardsForStore } from "@/lib/services/card.service";
import { listUserBudgets } from "@/lib/services/finance.service";
import { getAccountsForUser } from "@/lib/services/accounts.service";
import { listUserTransactionsForStore } from "@/lib/services/ledger.service";
import {
  listBeneficiariesForStore,
  listSecurityEvents,
} from "@/lib/services/user.service";

export async function GET(request: NextRequest) {
  const auth = await requireIdentityAuth(request);
  if (!auth.ok) return auth.response;

  const payload = {
    exportedAt: new Date().toISOString(),
    environment: "WALK_DEMO",
    profile: auth.user,
    accounts: await getAccountsForUser(auth.user.id),
    transactions: (await listUserTransactionsForStore(auth.user.id, { page: 1, pageSize: 100 })).items,
    beneficiaries: await listBeneficiariesForStore(auth.user.id),
    cards: await listUserCardsForStore(auth.user.id),
    budgets: listUserBudgets(auth.user.id),
    securityEvents: listSecurityEvents(auth.user.id),
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="walk-dados-pessoais-demo.json"',
      "Cache-Control": "no-store",
    },
  });
}
