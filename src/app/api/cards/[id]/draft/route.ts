import { NextRequest, NextResponse } from "next/server";
import {
  guardCsrfAndRateLimit,
  jsonError,
  requireIdentityAuth,
} from "@/lib/api-helpers";
import {
  discardCardDesignDraftForStore,
  saveCardDesignDraftForStore,
} from "@/lib/services/card.service";
import { cardStudioDraftSchema } from "@/lib/validation";

function resolveServiceStatus(err: unknown, fallback = 400): number {
  return typeof (err as { statusCode?: unknown })?.statusCode === "number"
    ? (err as { statusCode: number }).statusCode
    : fallback;
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const blocked = guardCsrfAndRateLimit(request, "card_studio_draft", 40, 60_000);
  if (blocked) return blocked;

  const auth = await requireIdentityAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = cardStudioDraftSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Rascunho de design inválido.",
        400
      );
    }

    const result = await saveCardDesignDraftForStore(auth.user.id, id, parsed.data.draft);
    return NextResponse.json({ card: result.card, savedAt: result.savedAt });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Erro ao guardar rascunho.",
      resolveServiceStatus(err, 400)
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const blocked = guardCsrfAndRateLimit(request, "card_studio_draft_delete", 30, 60_000);
  if (blocked) return blocked;

  const auth = await requireIdentityAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const result = await discardCardDesignDraftForStore(auth.user.id, id);
    return NextResponse.json({ card: result.card });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Erro ao descartar rascunho.",
      resolveServiceStatus(err, 400)
    );
  }
}
