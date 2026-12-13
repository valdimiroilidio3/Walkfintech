import { NextRequest, NextResponse } from "next/server";
import {
  guardCsrfAndRateLimit,
  jsonError,
  requireIdentityAuth,
} from "@/lib/api-helpers";
import {
  createUserCardWithReceiptForStore,
  listUserCardsForStore,
} from "@/lib/services/card.service";
import { cardCreateSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const auth = await requireIdentityAuth(request);
  if (!auth.ok) return auth.response;
  const cards = await listUserCardsForStore(auth.user.id);
  return NextResponse.json({ cards });
}

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "card_create", 15, 60_000);
  if (blocked) return blocked;

  const auth = await requireIdentityAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = cardCreateSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Dados de cartão inválidos.",
        400
      );
    }

    const result = await createUserCardWithReceiptForStore({
      userId: auth.user.id,
      ...parsed.data,
    });
    return NextResponse.json(
      { card: result.card, receipt: result.receipt },
      { status: 201 }
    );
  } catch (err) {
    const status =
      typeof (err as { statusCode?: unknown })?.statusCode === "number"
        ? (err as { statusCode: number }).statusCode
        : 400;
    return jsonError(
      err instanceof Error ? err.message : "Erro ao criar cartão.",
      status
    );
  }
}
