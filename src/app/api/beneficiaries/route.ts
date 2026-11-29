import { NextRequest, NextResponse } from "next/server";
import {
  guardCsrfAndRateLimit,
  jsonError,
  requireAuth,
} from "@/lib/api-helpers";
import {
  createBeneficiary,
  listBeneficiaries,
} from "@/lib/services/user.service";
import { beneficiarySchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;
  const beneficiaries = listBeneficiaries(auth.user.id);
  return NextResponse.json({ beneficiaries });
}

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "beneficiary_create", 20, 60_000);
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = beneficiarySchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Dados de beneficiário inválidos.",
        400
      );
    }

    const beneficiary = createBeneficiary({
      userId: auth.user.id,
      ...parsed.data,
    });
    return NextResponse.json({ beneficiary }, { status: 201 });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Erro ao criar beneficiário.",
      400
    );
  }
}
