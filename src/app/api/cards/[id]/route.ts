import { NextRequest, NextResponse } from "next/server";
import {
  guardCsrfAndRateLimit,
  jsonError,
  requireAuth,
} from "@/lib/api-helpers";
import { updateUserCardWithReceipt } from "@/lib/services/card.service";
import { cardUpdateSchema } from "@/lib/validation";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const blocked = guardCsrfAndRateLimit(request, "card_update", 30, 60_000);
  if (blocked) return blocked;

  const auth = requireAuth(request);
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

    const result = updateUserCardWithReceipt(auth.user.id, id, parsed.data);
    return NextResponse.json({ card: result.card, receipt: result.receipt });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Erro ao atualizar cartão.",
      400
    );
  }
}
