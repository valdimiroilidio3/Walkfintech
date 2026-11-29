import { NextRequest, NextResponse } from "next/server";
import {
  guardCsrfAndRateLimit,
  jsonError,
  requireAuth,
} from "@/lib/api-helpers";
import {
  deleteBeneficiary,
  toggleBeneficiaryFavorite,
} from "@/lib/services/user.service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const blocked = guardCsrfAndRateLimit(request, "beneficiary_patch", 30, 60_000);
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const updated = toggleBeneficiaryFavorite(auth.user.id, id);
  if (!updated) return jsonError("Beneficiário não encontrado.", 404);
  return NextResponse.json({ beneficiary: updated });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const blocked = guardCsrfAndRateLimit(request, "beneficiary_delete", 20, 60_000);
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const deleted = deleteBeneficiary(auth.user.id, id);
  if (!deleted) return jsonError("Beneficiário não encontrado.", 404);
  return NextResponse.json({ deleted: true });
}
