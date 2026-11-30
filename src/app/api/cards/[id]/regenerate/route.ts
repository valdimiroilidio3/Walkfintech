import { NextRequest, NextResponse } from "next/server";
import {
  guardCsrfAndRateLimit,
  jsonError,
  requireAuth,
} from "@/lib/api-helpers";
import { regenerateDisposableCard } from "@/lib/services/card.service";
import { cardRegenerateSchema } from "@/lib/validation";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const blocked = guardCsrfAndRateLimit(request, "card_regenerate", 30, 60_000);
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    let rawBody: unknown = {};
    try {
      rawBody = await request.json();
    } catch {
      rawBody = {};
    }

    const parsed = cardRegenerateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return jsonError("Pedido de regeneração inválido.", 400);
    }

    const result = regenerateDisposableCard(
      auth.user.id,
      id,
      parsed.data.reason
    );
    return NextResponse.json(result);
  } catch (err) {
    const status =
      typeof (err as { statusCode?: unknown })?.statusCode === "number"
        ? (err as { statusCode: number }).statusCode
        : 400;
    return jsonError(
      err instanceof Error ? err.message : "Erro ao regenerar cartão descartável.",
      status
    );
  }
}
