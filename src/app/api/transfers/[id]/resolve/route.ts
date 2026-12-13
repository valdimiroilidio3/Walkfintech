import { NextRequest, NextResponse } from "next/server";
import {
  guardCsrfAndRateLimit,
  jsonError,
  requireIdentityAuth,
} from "@/lib/api-helpers";
import {
  resolvePendingTransferForStore,
  TransferResolutionError,
} from "@/lib/services/transfer.service";
import { PgTransferResolutionError } from "@/lib/db/transfer.repository";
import { z } from "zod";

const resolveSchema = z.object({
  action: z.enum(["settle", "cancel", "fail"]),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const blocked = guardCsrfAndRateLimit(request, "transfer_resolve", 20, 60_000);
  if (blocked) return blocked;

  const auth = await requireIdentityAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = resolveSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Ação de reconciliação inválida.", 400);
    }

    const outcome = await resolvePendingTransferForStore({
      userId: auth.user.id,
      transactionId: id,
      action: parsed.data.action,
    });

    return NextResponse.json(outcome, {
      status: 200,
      headers: {
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    if (err instanceof TransferResolutionError || err instanceof PgTransferResolutionError) {
      return jsonError(err.message, err.statusCode, { code: err.code });
    }
    return jsonError(
      err instanceof Error ? err.message : "Erro ao reconciliar transferência.",
      400
    );
  }
}
