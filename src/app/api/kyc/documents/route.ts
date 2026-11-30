import { NextRequest, NextResponse } from "next/server";
import {
  getClientMeta,
  guardCsrfAndRateLimit,
  jsonError,
  requireAuth,
} from "@/lib/api-helpers";
import {
  FileSecurityError,
  KYC_MAX_FILE_BYTES,
} from "@/lib/security/file-inspector";
import { AuthError } from "@/lib/services/auth.service";
import { storePrivateKycDocument } from "@/lib/services/kyc.service";
import type { KycDocumentKind, KycIdDocumentType } from "@/lib/types";

const ALLOWED_KINDS = new Set<KycDocumentKind>([
  "identity_document",
  "proof_of_address",
  "selfie",
]);

const ALLOWED_DOC_TYPES = new Set<KycIdDocumentType>([
  "passport",
  "national_id",
  "residence_permit",
  "drivers_license",
]);

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(
    request,
    "kyc_doc_upload",
    15,
    10 * 60_000
  );
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const formData = await request.formData();
    const rawKind = formData.get("kind")?.toString() as KycDocumentKind | undefined;
    if (!rawKind || !ALLOWED_KINDS.has(rawKind)) {
      return jsonError("Tipo de envio documental inválido.", 400);
    }

    const rawDocType = formData.get("documentType")?.toString() as
      | KycIdDocumentType
      | undefined;
    const documentType =
      rawDocType && ALLOWED_DOC_TYPES.has(rawDocType) ? rawDocType : null;

    const fileEntry = formData.get("file");
    if (!fileEntry || typeof fileEntry === "string") {
      return jsonError("Seleciona um ficheiro válido para envio.", 400);
    }

    if (fileEntry.size > KYC_MAX_FILE_BYTES) {
      return jsonError("O ficheiro excede o limite máximo de 8 MB.", 413, {
        code: "file_too_large",
      });
    }

    const arrayBuffer = await fileEntry.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const { ipAddress, userAgent } = getClientMeta(request);
    const result = storePrivateKycDocument({
      userId: auth.user.id,
      kind: rawKind,
      documentType,
      originalFilename: fileEntry.name || "documento",
      buffer,
      ipAddress,
      userAgent,
    });

    // Never return raw file bytes, storage paths, or internal hashes
    return NextResponse.json(
      {
        document: result.document,
        kycProfile: result.kycProfile,
      },
      {
        status: 201,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (err) {
    if (err instanceof FileSecurityError) {
      return jsonError(err.message, err.statusCode, { code: err.code });
    }
    if (err instanceof AuthError) {
      return jsonError(err.message, err.statusCode, { code: err.code });
    }
    return jsonError("Falha ao processar o envio do documento.", 400);
  }
}
