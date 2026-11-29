import { NextRequest, NextResponse } from "next/server";
import {
  guardCsrfAndRateLimit,
  jsonError,
  requireAuth,
} from "@/lib/api-helpers";
import {
  deleteUserBudget,
  listUserBudgets,
  upsertUserBudget,
} from "@/lib/services/finance.service";
import { budgetUpsertSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const budgets = listUserBudgets(auth.user.id);
  return NextResponse.json({ budgets });
}

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "budget_upsert", 25, 60_000);
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = budgetUpsertSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Orçamento inválido.",
        400
      );
    }

    const budget = upsertUserBudget({
      userId: auth.user.id,
      ...parsed.data,
    });
    return NextResponse.json({ budget }, { status: 201 });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Erro ao guardar orçamento.",
      400
    );
  }
}

export async function DELETE(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "budget_delete", 20, 60_000);
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return jsonError("ID do orçamento obrigatório.", 400);

  const ok = deleteUserBudget(auth.user.id, id);
  if (!ok) return jsonError("Orçamento não encontrado.", 404);
  return NextResponse.json({ deleted: true });
}
