import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/api-helpers";
import { listUserCards } from "@/lib/services/card.service";
import { listUserBudgets } from "@/lib/services/finance.service";
import { getUserAccounts, listUserTransactions } from "@/lib/services/ledger.service";
import {
  listBeneficiaries,
  listSecurityEvents,
} from "@/lib/services/user.service";

export async function GET(request: NextRequest) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const payload = {
    exportedAt: new Date().toISOString(),
    environment: "WALK_DEMO",
    profile: auth.user,
    accounts: getUserAccounts(auth.user.id),
    transactions: listUserTransactions(auth.user.id, { page: 1, pageSize: 100 }).items,
    beneficiaries: listBeneficiaries(auth.user.id),
    cards: listUserCards(auth.user.id),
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
