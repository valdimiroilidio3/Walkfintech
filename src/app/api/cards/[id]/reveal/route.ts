import { NextRequest, NextResponse } from "next/server";
import {
  guardCsrfAndRateLimit,
  jsonError,
  requireAuth,
} from "@/lib/api-helpers";
import { revealAuthorizedCardDetails } from "@/lib/services/card.service";

function resolveServiceStatus(err: unknown, fallback = 400): number {
  return typeof (err as { statusCode?: unknown })?.statusCode === "number"
    ? (err as { statusCode: number }).statusCode
    : fallback;
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const blocked = guardCsrfAndRateLimit(request, "card_reveal", 15, 60_000);
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const details = revealAuthorizedCardDetails(auth.user.id, id);
    return NextResponse.json(
      { details },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, private",
          Pragma: "no-cache",
        },
      }
    );
  } catch (err) {
    return jsonError(
      err instanceof Error
        ? err.message
        : "Não foi possível autorizar a visualização dos dados do cartão.",
      resolveServiceStatus(err, 400)
    );
  }
}
