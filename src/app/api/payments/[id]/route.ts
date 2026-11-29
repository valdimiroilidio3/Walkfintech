import { NextRequest, NextResponse } from "next/server";
import {
  guardCsrfAndRateLimit,
  jsonError,
  requireAuth,
} from "@/lib/api-helpers";
import { cancelScheduledPayment } from "@/lib/services/transfer.service";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const blocked = guardCsrfAndRateLimit(request, "payments_delete", 20, 60_000);
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const ok = cancelScheduledPayment(auth.user.id, id);
  if (!ok) return jsonError("Pagamento agendado não encontrado.", 404);
  return NextResponse.json({ cancelled: true });
}
