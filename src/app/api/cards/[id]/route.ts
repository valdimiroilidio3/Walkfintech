import { NextRequest, NextResponse } from "next/server";
import {
  guardCsrfAndRateLimit,
  jsonError,
  requireIdentityAuth,
} from "@/lib/api-helpers";
import {
  getUserCardForStore,
  updateUserCardWithReceiptForStore,
} from "@/lib/services/card.service";
import { cardUpdateSchema } from "@/lib/validation";

function resolveServiceStatus(err: unknown, fallback = 400): number {
  return typeof (err as { statusCode?: unknown })?.statusCode === "number"
    ? (err as { statusCode: number }).statusCode
    : fallback;
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireIdentityAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const card = await getUserCardForStore(auth.user.id, id);
    return NextResponse.json({ card });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Erro ao carregar cartão.",
      resolveServiceStatus(err, 404)
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const blocked = guardCsrfAndRateLimit(request, "card_update", 30, 60_000);
  if (blocked) return blocked;

  const auth = await requireIdentityAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = cardUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Alterações de cartão inválidas.",
        400
      );
    }

    const result = await updateUserCardWithReceiptForStore(auth.user.id, id, parsed.data);
    return NextResponse.json({ card: result.card, receipt: result.receipt });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Erro ao atualizar cartão.",
      resolveServiceStatus(err, 400)
    );
  }
}
