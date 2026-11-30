import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getClientMeta,
  guardCsrfAndRateLimit,
  jsonError,
  requireAuth,
} from "@/lib/api-helpers";
import { AuthError } from "@/lib/services/auth.service";
import {
  getKycStatusForUser,
  saveKycPersonalInfo,
} from "@/lib/services/kyc.service";

// Strictly allow ONLY personal info fields — client can NEVER inject kycStatus or verificationStatus
const personalInfoSchema = z.object({
  legalFullName: z
    .string()
    .trim()
    .min(3, "Indica o teu nome legal completo.")
    .max(120, "Nome legal demasiado longo."),
  dateOfBirth: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data de nascimento inválida (AAAA-MM-DD)."),
  residenceCountry: z.string().trim().min(2).max(60),
  nationality: z.string().trim().max(60).optional().nullable(),
  addressLine1: z
    .string()
    .trim()
    .min(4, "Introduz a morada completa.")
    .max(140),
  addressLine2: z.string().trim().max(140).optional().nullable(),
  postalCode: z.string().trim().min(3, "Código postal inválido.").max(20),
  city: z.string().trim().min(2, "Introduz a cidade.").max(80),
  addressCountry: z.string().trim().min(2).max(60),
});

export async function PUT(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(
    request,
    "kyc_personal_info",
    20,
    60_000
  );
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = personalInfoSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Dados pessoais inválidos.",
        400,
        { issues: parsed.error.issues }
      );
    }

    const { ipAddress, userAgent } = getClientMeta(request);
    saveKycPersonalInfo({
      userId: auth.user.id,
      input: parsed.data,
      ipAddress,
      userAgent,
    });

    const fullStatus = getKycStatusForUser(auth.user.id);
    return NextResponse.json(fullStatus, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return jsonError(err.message, err.statusCode, { code: err.code });
    }
    return jsonError("Não foi possível guardar as informações pessoais.", 400);
  }
}
