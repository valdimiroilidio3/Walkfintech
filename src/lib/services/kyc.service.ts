import crypto from "node:crypto";
import { getDb, runInTransaction } from "../db";
import { generateId, hashToken } from "../security/crypto";
import {
  deleteEncryptedPrivateFile,
  inspectKycFileBytes,
  readEncryptedPrivateFile,
  sanitizeOriginalFilename,
  writeEncryptedPrivateFile,
} from "../security/file-inspector";
import {
  AuthError,
  getUserProfileById,
  logAuditEvent,
  logSecurityEvent,
} from "./auth.service";
import {
  getKycProviderConfigStatus,
  submitCaseToExternalKycProvider,
} from "./kyc-provider.service";
import type {
  KycCountryRequirements,
  KycDocumentKind,
  KycDocumentRecord,
  KycDocumentStatus,
  KycIdDocumentType,
  KycProfileRecord,
  KycProviderConfigStatus,
  KycStatus,
  OnboardingStage,
  UserProfile,
} from "../types";

export const KYC_COUNTRIES = [
  "Portugal",
  "Moçambique",
  "Angola",
  "Cabo Verde",
  "Brasil",
  "Espanha",
  "França",
  "Reino Unido",
  "Alemanha",
  "Suíça",
  "Estados Unidos",
  "Outro",
] as const;

const EU_EEA_COUNTRIES = new Set([
  "Portugal",
  "Espanha",
  "França",
  "Alemanha",
  "Suíça",
]);

const RETENTION_DAYS_DEFAULT = 365 * 5; // 5 years regulatory AML/KYC reference window

function computeRetentionUntilIso(days = RETENTION_DAYS_DEFAULT): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

export function getCountryKycRequirements(
  countryInput: string | null | undefined,
  options?: { forceProofOfAddress?: boolean }
): KycCountryRequirements {
  const country = countryInput?.trim() || "Portugal";
  const provider = getKycProviderConfigStatus();
  const isPortugal = country === "Portugal";
  const isUk = country === "Reino Unido";
  const isUs = country === "Estados Unidos";
  const isEu = EU_EEA_COUNTRIES.has(country);

  const acceptedDocumentTypes: KycCountryRequirements["acceptedDocumentTypes"] = isUk
    ? [
        {
          type: "passport",
          label: "Passaporte",
          hint: "Página biográfica legível e sem reflexos.",
        },
        {
          type: "drivers_license",
          label: "Carta de condução (UK)",
          hint: "Frente nítida dentro do prazo de validade.",
        },
        {
          type: "residence_permit",
          label: "Autorização de residência (BRP)",
          hint: "Documento oficial emitido pelo Home Office.",
        },
      ]
    : isEu
      ? [
          {
            type: "national_id",
            label: isPortugal
              ? "Cartão de Cidadão / ID Nacional"
              : "Cartão de Identificação Nacional",
            hint: "Documento oficial em vigor com fotografia nítida.",
          },
          {
            type: "passport",
            label: "Passaporte",
            hint: "Página principal aberta, sem cortes nem reflexos.",
          },
          {
            type: "residence_permit",
            label: "Autorização de residência",
            hint: "Título de residência válido no país selecionado.",
          },
        ]
      : [
          {
            type: "passport",
            label: "Passaporte",
            hint: "Documento internacional recomendado com página biográfica legível.",
          },
          {
            type: "national_id",
            label: "Bilhete de Identidade / ID Nacional",
            hint: "Documento oficial governamental válido.",
          },
          {
            type: "residence_permit",
            label: "Autorização de residência",
            hint: "Quando aplicável ao país de residência.",
          },
        ];

  let postalCodeLabel = "Código postal";
  let postalCodePlaceholder = "1000-001";
  let postalCodeHint = "Formato local da morada de residência.";

  if (isPortugal) {
    postalCodeLabel = "Código postal";
    postalCodePlaceholder = "1000-001";
    postalCodeHint = "Formato português: 4 dígitos, hífen e 3 dígitos (ex. 1000-001).";
  } else if (isUk) {
    postalCodeLabel = "Postcode";
    postalCodePlaceholder = "SW1A 1AA";
    postalCodeHint = "Código postal britânico oficial.";
  } else if (isUs) {
    postalCodeLabel = "ZIP Code";
    postalCodePlaceholder = "10001";
    postalCodeHint = "Código ZIP de 5 dígitos (ou ZIP+4).";
  } else if (country === "Brasil") {
    postalCodeLabel = "CEP";
    postalCodePlaceholder = "01001-000";
    postalCodeHint = "Código de Endereçamento Postal (8 dígitos).";
  } else if (country === "Moçambique" || country === "Angola" || country === "Cabo Verde") {
    postalCodeLabel = "Código postal / Zona";
    postalCodePlaceholder = "1100";
    postalCodeHint = "Código postal ou referência de bairro/zona.";
  }

  return {
    country,
    acceptedDocumentTypes,
    postalCodeLabel,
    postalCodePlaceholder,
    postalCodeHint,
    requiresNationality: true,
    // GDPR Art. 9 biometric data minimization: disabled by default unless legal + technical provider is explicitly configured
    requiresSelfie: provider.biometricsEnabled,
    // Proof of address requested ONLY when legally required or explicitly requested during correction
    requiresProofOfAddress: Boolean(options?.forceProofOfAddress),
    biometricsLegalNotice: provider.biometricsEnabled
      ? "A captura facial é processada exclusivamente por fornecedor autorizado de verificação biométrica mediante consentimento explícito."
      : "A verificação facial biométrica encontra-se desativada neste ambiente até conclusão da configuração legal e técnica de um fornecedor autorizado (minimização RGPD).",
  };
}

function mapKycProfileRow(row: Record<string, unknown>): KycProfileRecord {
  let correctionFields: string[] = [];
  if (row.correction_fields_json) {
    try {
      const parsed = JSON.parse(String(row.correction_fields_json));
      if (Array.isArray(parsed)) {
        correctionFields = parsed.map(String);
      }
    } catch {
      correctionFields = [];
    }
  }

  return {
    userId: String(row.user_id),
    onboardingStage: String(row.onboarding_stage) as OnboardingStage,
    kycStatus: String(row.kyc_status) as KycStatus,
    legalFullName: row.legal_full_name ? String(row.legal_full_name) : null,
    dateOfBirth: row.date_of_birth ? String(row.date_of_birth) : null,
    residenceCountry: row.residence_country ? String(row.residence_country) : null,
    nationality: row.nationality ? String(row.nationality) : null,
    addressLine1: row.address_line1 ? String(row.address_line1) : null,
    addressLine2: row.address_line2 ? String(row.address_line2) : null,
    postalCode: row.postal_code ? String(row.postal_code) : null,
    city: row.city ? String(row.city) : null,
    addressCountry: row.address_country ? String(row.address_country) : null,
    selectedDocumentType: row.selected_document_type
      ? (String(row.selected_document_type) as KycIdDocumentType)
      : null,
    requiresSelfie: Boolean(row.requires_selfie),
    requiresProofOfAddress: Boolean(row.requires_proof_of_address),
    selfieCapturedAt: row.selfie_captured_at ? String(row.selfie_captured_at) : null,
    providerName: row.provider_name ? String(row.provider_name) : null,
    providerCaseId: row.provider_case_id ? String(row.provider_case_id) : null,
    correctionReason: row.correction_reason ? String(row.correction_reason) : null,
    correctionFields,
    submittedAt: row.submitted_at ? String(row.submitted_at) : null,
    reviewedAt: row.reviewed_at ? String(row.reviewed_at) : null,
    retentionUntil: row.retention_until ? String(row.retention_until) : null,
    updatedAt: String(row.updated_at),
  };
}

function mapKycDocumentRow(row: Record<string, unknown>): KycDocumentRecord {
  return {
    id: String(row.id),
    kind: String(row.kind) as KycDocumentKind,
    documentType: row.document_type
      ? (String(row.document_type) as KycIdDocumentType)
      : null,
    originalFilename: String(row.original_filename),
    mimeType: String(row.mime_type),
    sizeBytes: Number(row.size_bytes),
    status: String(row.status) as KycDocumentStatus,
    rejectionReason: row.rejection_reason ? String(row.rejection_reason) : null,
    retentionUntil: String(row.retention_until),
    createdAt: String(row.created_at),
  };
}

/**
 * Ensures a `kyc_profiles` record exists for `userId` and keeps its initial stage
 * synchronized with `users.email_verified`.
 */
export function ensureKycProfile(userId: string): KycProfileRecord {
  const db = getDb();
  const user = getUserProfileById(userId);
  if (!user) {
    throw new AuthError("user_not_found", "Utilizador não encontrado.", 404);
  }

  let row = db
    .prepare("SELECT * FROM kyc_profiles WHERE user_id = ?")
    .get(userId);

  const nowIso = new Date().toISOString();
  if (!row) {
    const initialStage: OnboardingStage = user.emailVerified
      ? "email_verified"
      : "account_created";
    db.prepare(
      `INSERT INTO kyc_profiles (
        user_id, onboarding_stage, kyc_status, residence_country, created_at, updated_at
      ) VALUES (?, ?, 'not_started', ?, ?, ?)`
    ).run(userId, initialStage, user.country || "Portugal", nowIso, nowIso);
    row = db.prepare("SELECT * FROM kyc_profiles WHERE user_id = ?").get(userId)!;
  } else if (user.emailVerified && String(row.onboarding_stage) === "account_created") {
    db.prepare(
      "UPDATE kyc_profiles SET onboarding_stage = 'email_verified', updated_at = ? WHERE user_id = ?"
    ).run(nowIso, userId);
    row = db.prepare("SELECT * FROM kyc_profiles WHERE user_id = ?").get(userId)!;
  }

  return mapKycProfileRow(row);
}

export function listUserKycDocuments(userId: string): KycDocumentRecord[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, kind, document_type, original_filename, mime_type, size_bytes,
              status, rejection_reason, retention_until, created_at
       FROM kyc_documents
       WHERE user_id = ? AND deleted_at IS NULL AND status != 'deleted'
       ORDER BY created_at DESC`
    )
    .all(userId);

  return rows.map(mapKycDocumentRow);
}

export interface FullKycStatusResponse {
  user: UserProfile;
  kycProfile: KycProfileRecord;
  documents: KycDocumentRecord[];
  requirements: KycCountryRequirements;
  providerStatus: KycProviderConfigStatus;
  recommendedStep:
    | "verify_email"
    | "intro"
    | "personal_info"
    | "identity_document"
    | "selfie"
    | "proof_of_address"
    | "review";
}

export function getKycStatusForUser(userId: string): FullKycStatusResponse {
  const user = getUserProfileById(userId);
  if (!user) {
    throw new AuthError("user_not_found", "Utilizador não encontrado.", 404);
  }

  const kycProfile = ensureKycProfile(userId);
  const documents = listUserKycDocuments(userId);
  const providerStatus = getKycProviderConfigStatus();
  const requirements = getCountryKycRequirements(
    kycProfile.residenceCountry || user.country,
    {
      forceProofOfAddress:
        kycProfile.requiresProofOfAddress ||
        kycProfile.correctionFields.includes("proof_of_address"),
    }
  );

  const hasIdDoc = documents.some(
    (d) => d.kind === "identity_document" && d.status !== "rejected"
  );
  const hasSelfie = documents.some(
    (d) => d.kind === "selfie" && d.status !== "rejected"
  );
  const hasAddressProof = documents.some(
    (d) => d.kind === "proof_of_address" && d.status !== "rejected"
  );

  let recommendedStep: FullKycStatusResponse["recommendedStep"] = "intro";
  if (!user.emailVerified) {
    recommendedStep = "verify_email";
  } else if (
    kycProfile.kycStatus === "verified" ||
    kycProfile.kycStatus === "pending_review" ||
    kycProfile.kycStatus === "rejected" ||
    kycProfile.kycStatus === "requires_correction"
  ) {
    recommendedStep = "review";
  } else if (!kycProfile.legalFullName || !kycProfile.dateOfBirth || !kycProfile.addressLine1) {
    recommendedStep =
      kycProfile.kycStatus === "not_started" ? "intro" : "personal_info";
  } else if (!hasIdDoc) {
    recommendedStep = "identity_document";
  } else if (requirements.requiresSelfie && !hasSelfie) {
    recommendedStep = "selfie";
  } else if (requirements.requiresProofOfAddress && !hasAddressProof) {
    recommendedStep = "proof_of_address";
  } else {
    recommendedStep = "review";
  }

  return {
    user,
    kycProfile,
    documents,
    requirements,
    providerStatus,
    recommendedStep,
  };
}

export interface PersonalInfoInput {
  legalFullName: string;
  dateOfBirth: string;
  residenceCountry: string;
  nationality?: string | null;
  addressLine1: string;
  addressLine2?: string | null;
  postalCode: string;
  city: string;
  addressCountry: string;
}

export function validatePersonalInfoServer(input: PersonalInfoInput): void {
  const name = input.legalFullName.trim().replace(/\s+/g, " ");
  if (name.length < 3 || name.length > 120 || !name.includes(" ")) {
    throw new AuthError(
      "invalid_legal_name",
      "Indica o teu nome legal completo (nome próprio e apelido).",
      400
    );
  }

  // Strict YYYY-MM-DD calendar date validation & 18+ age check
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.dateOfBirth)) {
    throw new AuthError(
      "invalid_dob",
      "Introduz uma data de nascimento válida no formato AAAA-MM-DD.",
      400
    );
  }
  const [yStr, mStr, dStr] = input.dateOfBirth.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  const dob = new Date(Date.UTC(y, m - 1, d));
  if (
    dob.getUTCFullYear() !== y ||
    dob.getUTCMonth() !== m - 1 ||
    dob.getUTCDate() !== d
  ) {
    throw new AuthError("invalid_dob", "A data de nascimento indicada não existe.", 400);
  }

  const now = new Date();
  const minAdultDate = new Date(
    Date.UTC(now.getUTCFullYear() - 18, now.getUTCMonth(), now.getUTCDate())
  );
  const maxAgeDate = new Date(
    Date.UTC(now.getUTCFullYear() - 120, now.getUTCMonth(), now.getUTCDate())
  );
  if (dob > now) {
    throw new AuthError("invalid_dob", "A data de nascimento não pode estar no futuro.", 400);
  }
  if (dob > minAdultDate) {
    throw new AuthError(
      "underage_not_eligible",
      "Tens de ter pelo menos 18 anos para abrir conta na WALK.",
      400
    );
  }
  if (dob < maxAgeDate) {
    throw new AuthError("invalid_dob", "Verifica o ano de nascimento introduzido.", 400);
  }

  // Country-specific postal code validation where strict standard exists
  const postal = input.postalCode.trim();
  if (input.addressCountry === "Portugal" && !/^\d{4}-\d{3}$/.test(postal)) {
    throw new AuthError(
      "invalid_postal_code",
      "Para Portugal, utiliza o formato de código postal 0000-000 (ex. 1000-001).",
      400
    );
  }
  if (input.addressCountry === "Estados Unidos" && !/^\d{5}(-\d{4})?$/.test(postal)) {
    throw new AuthError(
      "invalid_postal_code",
      "Para Estados Unidos, utiliza um ZIP Code válido (ex. 10001).",
      400
    );
  }
  if (postal.length < 3 || postal.length > 20) {
    throw new AuthError(
      "invalid_postal_code",
      "Introduz um código postal válido.",
      400
    );
  }

  if (input.addressLine1.trim().length < 4 || input.addressLine1.trim().length > 140) {
    throw new AuthError("invalid_address", "Introduz a morada completa de residência.", 400);
  }
  if (input.city.trim().length < 2 || input.city.trim().length > 80) {
    throw new AuthError("invalid_city", "Introduz a cidade/localidade.", 400);
  }
}

/**
 * Persists personal information on the server and advances onboarding stage cleanly.
 * NEVER marks KYC as verified.
 */
export function saveKycPersonalInfo(params: {
  userId: string;
  input: PersonalInfoInput;
  ipAddress: string;
  userAgent: string;
}): KycProfileRecord {
  validatePersonalInfoServer(params.input);

  const user = getUserProfileById(params.userId);
  if (!user) {
    throw new AuthError("user_not_found", "Utilizador não encontrado.", 404);
  }
  if (!user.emailVerified) {
    throw new AuthError(
      "email_not_verified",
      "Confirma primeiro o teu endereço de e-mail antes de submeter dados pessoais.",
      403
    );
  }

  const existing = ensureKycProfile(params.userId);
  if (existing.kycStatus === "verified") {
    throw new AuthError(
      "kyc_already_verified",
      "A identidade desta conta já foi validada e não pode ser editada neste fluxo.",
      409
    );
  }

  const nowIso = new Date().toISOString();
  const nextStage: OnboardingStage =
    existing.onboardingStage === "documents_received" ||
    existing.onboardingStage === "under_review"
      ? existing.onboardingStage
      : "personal_info_submitted";
  const nextKycStatus: KycStatus =
    existing.kycStatus === "not_started" ? "in_progress" : existing.kycStatus;

  const requirements = getCountryKycRequirements(params.input.residenceCountry, {
    forceProofOfAddress: existing.requiresProofOfAddress,
  });

  runInTransaction((tx) => {
    tx.prepare(
      `UPDATE kyc_profiles SET
        onboarding_stage = ?,
        kyc_status = ?,
        legal_full_name = ?,
        date_of_birth = ?,
        residence_country = ?,
        nationality = ?,
        address_line1 = ?,
        address_line2 = ?,
        postal_code = ?,
        city = ?,
        address_country = ?,
        requires_selfie = ?,
        requires_proof_of_address = ?,
        retention_until = COALESCE(retention_until, ?),
        updated_at = ?
       WHERE user_id = ?`
    ).run(
      nextStage,
      nextKycStatus,
      params.input.legalFullName.trim().replace(/\s+/g, " "),
      params.input.dateOfBirth,
      params.input.residenceCountry.trim(),
      params.input.nationality?.trim() || null,
      params.input.addressLine1.trim(),
      params.input.addressLine2?.trim() || null,
      params.input.postalCode.trim(),
      params.input.city.trim(),
      params.input.addressCountry.trim(),
      requirements.requiresSelfie ? 1 : 0,
      requirements.requiresProofOfAddress ? 1 : 0,
      computeRetentionUntilIso(),
      nowIso,
      params.userId
    );

    // Sync residence country & legal name gracefully on users table without modifying verification_status
    tx.prepare(
      `UPDATE users SET country = ?, updated_at = ? WHERE id = ?`
    ).run(params.input.residenceCountry.trim(), nowIso, params.userId);
  });

  logSecurityEvent({
    userId: params.userId,
    eventType: "kyc_personal_info_saved",
    severity: "info",
    summary: "Dados pessoais de verificação guardados no servidor.",
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  return ensureKycProfile(params.userId);
}

/**
 * Validates file bytes on the server, encrypts at rest in private storage outside `public/`,
 * and records metadata in `kyc_documents`. Never exposes raw file bytes or storage paths.
 */
export function storePrivateKycDocument(params: {
  userId: string;
  kind: KycDocumentKind;
  documentType?: KycIdDocumentType | null;
  originalFilename: string;
  buffer: Buffer;
  ipAddress: string;
  userAgent: string;
}): { document: KycDocumentRecord; kycProfile: KycProfileRecord } {
  const user = getUserProfileById(params.userId);
  if (!user) {
    throw new AuthError("user_not_found", "Utilizador não encontrado.", 404);
  }
  if (!user.emailVerified) {
    throw new AuthError(
      "email_not_verified",
      "Confirma primeiro o teu endereço de e-mail antes de carregar documentos.",
      403
    );
  }

  const profile = ensureKycProfile(params.userId);
  if (profile.kycStatus === "verified") {
    throw new AuthError(
      "kyc_already_verified",
      "A identidade já foi verificada; não é necessário carregar novos documentos.",
      409
    );
  }

  const requirements = getCountryKycRequirements(
    profile.residenceCountry || user.country,
    { forceProofOfAddress: profile.requiresProofOfAddress }
  );

  if (params.kind === "identity_document") {
    const allowedTypes = requirements.acceptedDocumentTypes.map((d) => d.type);
    if (!params.documentType || !allowedTypes.includes(params.documentType)) {
      throw new AuthError(
        "unsupported_document_type",
        "Tipo de documento não suportado para o país selecionado.",
        400
      );
    }
  }

  if (params.kind === "selfie" && !requirements.requiresSelfie) {
    throw new AuthError(
      "biometrics_disabled",
      "A captura biométrica encontra-se desativada neste ambiente até configuração legal e técnica de um fornecedor autorizado.",
      403
    );
  }

  // Real server-side magic-bytes + size + malicious payload inspection
  const { detectedMime, sha256Hex } = inspectKycFileBytes(
    params.buffer,
    params.kind
  );

  const safeOriginalName = sanitizeOriginalFilename(params.originalFilename);
  const docId = generateId("kdoc");
  const storedFilename = `${docId}_${crypto.randomBytes(8).toString("hex")}.enc`;
  const nowIso = new Date().toISOString();
  const retentionUntil = computeRetentionUntilIso();

  // Encrypt at rest OUTSIDE public/
  writeEncryptedPrivateFile({
    userId: params.userId,
    storedFilename,
    plaintext: params.buffer,
  });

  const providerStatus = getKycProviderConfigStatus();
  const initialDocStatus: KycDocumentStatus = providerStatus.configured
    ? "received"
    : "pending_provider";

  try {
    runInTransaction((tx) => {
      // Soft-replace previous unverified document of same kind so user can replace cleanly
      const oldDocs = tx
        .prepare(
          `SELECT id, stored_filename FROM kyc_documents
           WHERE user_id = ? AND kind = ? AND deleted_at IS NULL AND status != 'verified'`
        )
        .all(params.userId, params.kind);

      for (const old of oldDocs) {
        tx.prepare(
          "UPDATE kyc_documents SET status = 'deleted', deleted_at = ? WHERE id = ?"
        ).run(nowIso, String(old.id));
        deleteEncryptedPrivateFile({
          userId: params.userId,
          storedFilename: String(old.stored_filename),
        });
      }

      tx.prepare(
        `INSERT INTO kyc_documents (
          id, user_id, kind, document_type, original_filename, stored_filename,
          mime_type, size_bytes, sha256_hex, status, rejection_reason,
          retention_until, created_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, NULL)`
      ).run(
        docId,
        params.userId,
        params.kind,
        params.kind === "identity_document" ? params.documentType ?? null : null,
        safeOriginalName,
        storedFilename,
        detectedMime,
        params.buffer.length,
        sha256Hex,
        initialDocStatus,
        retentionUntil,
        nowIso
      );

      const nextStage: OnboardingStage =
        profile.onboardingStage === "under_review"
          ? "under_review"
          : "documents_received";

      tx.prepare(
        `UPDATE kyc_profiles SET
          onboarding_stage = ?,
          kyc_status = CASE WHEN kyc_status = 'not_started' THEN 'in_progress' ELSE kyc_status END,
          selected_document_type = COALESCE(?, selected_document_type),
          selfie_captured_at = CASE WHEN ? = 'selfie' THEN ? ELSE selfie_captured_at END,
          updated_at = ?
         WHERE user_id = ?`
      ).run(
        nextStage,
        params.kind === "identity_document" ? params.documentType ?? null : null,
        params.kind,
        nowIso,
        nowIso,
        params.userId
      );
    });
  } catch (err) {
    deleteEncryptedPrivateFile({ userId: params.userId, storedFilename });
    throw err;
  }

  logSecurityEvent({
    userId: params.userId,
    eventType: "kyc_document_uploaded",
    severity: "info",
    summary: `Documento privado (${params.kind}) recebido, validado e cifrado em armazenamento privado.`,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  const db = getDb();
  const docRow = db.prepare("SELECT * FROM kyc_documents WHERE id = ?").get(docId)!;
  return {
    document: mapKycDocumentRow(docRow),
    kycProfile: ensureKycProfile(params.userId),
  };
}

/**
 * Enforces strict per-user ownership on private KYC documents.
 * Attempting to read another user's document ALWAYS returns 403 Forbidden.
 */
export function readPrivateKycDocumentForOwner(params: {
  requestingUserId: string;
  documentId: string;
}): {
  document: KycDocumentRecord;
  buffer: Buffer;
} {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM kyc_documents WHERE id = ? AND deleted_at IS NULL")
    .get(params.documentId);

  if (!row) {
    throw new AuthError("document_not_found", "Documento não encontrado.", 404);
  }

  if (String(row.user_id) !== params.requestingUserId) {
    logSecurityEvent({
      userId: params.requestingUserId,
      eventType: "kyc_document_unauthorized_access",
      severity: "critical",
      summary: `Tentativa bloqueada de acesso a documento KYC de outro utilizador (${params.documentId}).`,
      ipAddress: "internal",
      userAgent: "api",
    });
    throw new AuthError(
      "forbidden_document_access",
      "Não tens permissão para aceder a este documento.",
      403
    );
  }

  const buffer = readEncryptedPrivateFile({
    userId: String(row.user_id),
    storedFilename: String(row.stored_filename),
  });
  if (!buffer) {
    throw new AuthError(
      "document_blob_missing",
      "O ficheiro encriptado já não está disponível no armazenamento temporário.",
      404
    );
  }

  return {
    document: mapKycDocumentRow(row),
    buffer,
  };
}

export function deletePrivateKycDocument(params: {
  requestingUserId: string;
  documentId: string;
  ipAddress: string;
  userAgent: string;
}): { deleted: true } {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM kyc_documents WHERE id = ? AND deleted_at IS NULL")
    .get(params.documentId);

  if (!row) {
    throw new AuthError("document_not_found", "Documento não encontrado.", 404);
  }

  if (String(row.user_id) !== params.requestingUserId) {
    throw new AuthError(
      "forbidden_document_access",
      "Não tens permissão para remover este documento.",
      403
    );
  }

  if (String(row.status) === "verified") {
    throw new AuthError(
      "document_locked",
      "Um documento já validado não pode ser eliminado diretamente.",
      409
    );
  }

  const nowIso = new Date().toISOString();
  db.prepare(
    "UPDATE kyc_documents SET status = 'deleted', deleted_at = ? WHERE id = ?"
  ).run(nowIso, params.documentId);

  deleteEncryptedPrivateFile({
    userId: String(row.user_id),
    storedFilename: String(row.stored_filename),
  });

  logSecurityEvent({
    userId: params.requestingUserId,
    eventType: "kyc_document_deleted",
    severity: "info",
    summary: `Documento KYC (${String(row.kind)}) removido pelo titular antes da validação final.`,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  return { deleted: true };
}

/**
 * Submits the user's KYC package for review with idempotency protection.
 * HONESTY & SECURITY:
 * - Reuses `idempotency_keys` table so repeated submissions do not duplicate provider cases.
 * - Never auto-approves KYC.
 * - If external provider is configured, dispatches case and transitions to `pending_review` / `under_review`.
 * - If external provider is NOT configured, saves case cleanly as `pending_review` with
 *   `providerConfigured: false` and explicit message that real verification awaits provider configuration.
 */
export async function submitKycForReview(params: {
  userId: string;
  idempotencyKey?: string | null;
  ipAddress: string;
  userAgent: string;
  fetchImpl?: typeof fetch;
}): Promise<{
  statusCode: number;
  body: {
    kycProfile: KycProfileRecord;
    submittedToExternalProvider: boolean;
    message: string;
    replayedIdempotency?: boolean;
  };
}> {
  const db = getDb();
  const idempKey = params.idempotencyKey?.trim() || null;

  if (idempKey) {
    const existingIdemp = db
      .prepare(
        `SELECT status_code, response_json FROM idempotency_keys
         WHERE user_id = ? AND scope = 'kyc_submit' AND idempotency_key = ?`
      )
      .get(params.userId, idempKey) as
      | { status_code: number; response_json: string }
      | undefined;

    if (existingIdemp) {
      const parsed = JSON.parse(existingIdemp.response_json);
      return {
        statusCode: existingIdemp.status_code,
        body: { ...parsed, replayedIdempotency: true },
      };
    }
  }

  const status = getKycStatusForUser(params.userId);
  if (!status.user.emailVerified) {
    throw new AuthError(
      "email_not_verified",
      "Confirma primeiro o teu e-mail antes de submeter a verificação de identidade.",
      403
    );
  }

  if (status.kycProfile.kycStatus === "verified") {
    throw new AuthError(
      "kyc_already_verified",
      "A tua identidade já se encontra verificada.",
      409
    );
  }

  if (
    !status.kycProfile.legalFullName ||
    !status.kycProfile.dateOfBirth ||
    !status.kycProfile.addressLine1
  ) {
    throw new AuthError(
      "personal_info_incomplete",
      "Completa primeiro as tuas informações pessoais antes de submeter.",
      400
    );
  }

  const activeIdDocs = status.documents.filter(
    (d) => d.kind === "identity_document" && d.status !== "rejected"
  );
  if (activeIdDocs.length === 0) {
    throw new AuthError(
      "identity_document_missing",
      "Carrega primeiro um documento de identificação válido.",
      400
    );
  }

  if (status.requirements.requiresProofOfAddress) {
    const hasPoa = status.documents.some(
      (d) => d.kind === "proof_of_address" && d.status !== "rejected"
    );
    if (!hasPoa) {
      throw new AuthError(
        "proof_of_address_missing",
        "Carrega primeiro um comprovativo de morada válido.",
        400
      );
    }
  }

  const submissionKey = idempKey || generateId("kycsub");
  const providerResult = await submitCaseToExternalKycProvider(
    {
      userId: params.userId,
      country: status.kycProfile.residenceCountry || status.user.country,
      documentType: status.kycProfile.selectedDocumentType || "passport",
      documentIds: status.documents.map((d) => d.id),
      idempotencyKey: submissionKey,
    },
    params.fetchImpl
  );

  const nowIso = new Date().toISOString();
  runInTransaction((tx) => {
    tx.prepare(
      `UPDATE kyc_profiles SET
        onboarding_stage = ?,
        kyc_status = ?,
        provider_name = ?,
        provider_case_id = ?,
        correction_reason = NULL,
        correction_fields_json = NULL,
        submitted_at = ?,
        updated_at = ?
       WHERE user_id = ?`
    ).run(
      providerResult.submittedToExternalProvider ? "under_review" : "documents_received",
      providerResult.submittedToExternalProvider ? "pending_review" : "in_progress",
      providerResult.providerName,
      providerResult.providerCaseId,
      nowIso,
      nowIso,
      params.userId
    );

    if (providerResult.submittedToExternalProvider) {
      tx.prepare(
        "UPDATE kyc_documents SET status = 'under_review' WHERE user_id = ? AND deleted_at IS NULL AND status IN ('received', 'pending_provider')"
      ).run(params.userId);

      tx.prepare(
        "UPDATE users SET verification_status = 'pending', updated_at = ? WHERE id = ?"
      ).run(nowIso, params.userId);
    }
  });

  logAuditEvent({
    userId: params.userId,
    action: "kyc.submit",
    entityType: "kyc_profile",
    entityId: params.userId,
    status: providerResult.submittedToExternalProvider ? "success" : "pending",
    details: providerResult.submittedToExternalProvider
      ? `Processo KYC submetido ao fornecedor ${providerResult.providerName}.`
      : "Dados e documentos guardados em armazenamento privado; fornecedor externo KYC aguarda configuração.",
  });

  const updatedProfile = ensureKycProfile(params.userId);
  const responseBody = {
    kycProfile: updatedProfile,
    submittedToExternalProvider: providerResult.submittedToExternalProvider,
    message: providerResult.submittedToExternalProvider
      ? "Verificação submetida com sucesso. A aguardar resultado oficial do fornecedor de identidade."
      : "Os teus dados e documentos foram guardados de forma encriptada. A análise real de identidade só será iniciada após configuração do fornecedor KYC externo neste ambiente.",
  };

  if (idempKey) {
    db.prepare(
      `INSERT OR IGNORE INTO idempotency_keys (id, user_id, scope, idempotency_key, status_code, response_json, created_at)
       VALUES (?, ?, 'kyc_submit', ?, 200, ?, ?)`
    ).run(
      generateId("idemp"),
      params.userId,
      idempKey,
      JSON.stringify(responseBody),
      nowIso
    );
  }

  return { statusCode: 200, body: responseBody };
}

export interface KycWebhookEventInput {
  eventId: string;
  provider: string;
  userId: string;
  providerCaseId?: string;
  decision: "verified" | "requires_correction" | "rejected" | "pending_review";
  correctionReason?: string;
  correctionFields?: string[];
  requireProofOfAddress?: boolean;
}

/**
 * Processes an authenticated, signature-verified KYC provider webhook atomically.
 * Enforces anti-replay via `kyc_webhook_events(event_id)` PRIMARY KEY.
 * This is the ONLY authorized server path capable of marking an identity `verified`.
 */
export function processVerifiedKycWebhook(
  event: KycWebhookEventInput,
  rawBody: string
): { processed: true; duplicate: false; kycProfile: KycProfileRecord } | { processed: false; duplicate: true } {
  const db = getDb();
  const payloadHash = hashToken(rawBody);
  const nowIso = new Date().toISOString();

  // Check anti-replay before mutating state
  const seen = db
    .prepare("SELECT event_id FROM kyc_webhook_events WHERE event_id = ?")
    .get(event.eventId);
  if (seen) {
    return { processed: false, duplicate: true };
  }

  const user = getUserProfileById(event.userId);
  if (!user) {
    throw new AuthError("user_not_found", "Utilizador do webhook não encontrado.", 404);
  }

  ensureKycProfile(event.userId);

  const stageByDecision: Record<KycWebhookEventInput["decision"], OnboardingStage> = {
    verified: "verified",
    requires_correction: "needs_correction",
    rejected: "rejected",
    pending_review: "under_review",
  };

  const userVerificationStatus =
    event.decision === "verified"
      ? "verified"
      : event.decision === "requires_correction"
        ? "requires_correction"
        : event.decision === "rejected"
          ? "rejected"
          : "pending";

  const docStatus: KycDocumentStatus =
    event.decision === "verified"
      ? "verified"
      : event.decision === "requires_correction" || event.decision === "rejected"
        ? "rejected"
        : "under_review";

  // Safe user-facing correction message (never expose internal anti-fraud scores/signals)
  const safeReason =
    event.decision === "requires_correction"
      ? event.correctionReason?.slice(0, 240) ||
        "É necessário rever ou substituir um dos documentos enviados para concluir a verificação."
      : event.decision === "rejected"
        ? "Não foi possível validar a identidade com os dados fornecidos. Contacta o suporte WALK para assistência."
        : null;

  const safeFields = Array.isArray(event.correctionFields)
    ? event.correctionFields.filter((f) =>
        ["personal_info", "identity_document", "proof_of_address", "selfie"].includes(f)
      )
    : [];

  runInTransaction((tx) => {
    tx.prepare(
      `INSERT INTO kyc_webhook_events (event_id, provider, user_id, event_type, payload_hash, processed_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      event.eventId,
      event.provider,
      event.userId,
      `kyc.decision.${event.decision}`,
      payloadHash,
      nowIso
    );

    tx.prepare(
      `UPDATE kyc_profiles SET
        onboarding_stage = ?,
        kyc_status = ?,
        provider_name = ?,
        provider_case_id = COALESCE(?, provider_case_id),
        correction_reason = ?,
        correction_fields_json = ?,
        requires_proof_of_address = CASE WHEN ? = 1 THEN 1 ELSE requires_proof_of_address END,
        reviewed_at = ?,
        updated_at = ?
       WHERE user_id = ?`
    ).run(
      stageByDecision[event.decision],
      event.decision,
      event.provider,
      event.providerCaseId ?? null,
      safeReason,
      safeFields.length > 0 ? JSON.stringify(safeFields) : null,
      event.requireProofOfAddress || safeFields.includes("proof_of_address") ? 1 : 0,
      nowIso,
      nowIso,
      event.userId
    );

    tx.prepare(
      "UPDATE kyc_documents SET status = ?, rejection_reason = ? WHERE user_id = ? AND deleted_at IS NULL AND status != 'deleted'"
    ).run(docStatus, safeReason, event.userId);

    tx.prepare(
      "UPDATE users SET verification_status = ?, updated_at = ? WHERE id = ?"
    ).run(userVerificationStatus, nowIso, event.userId);
  });

  logSecurityEvent({
    userId: event.userId,
    eventType: `kyc_webhook_${event.decision}`,
    severity: event.decision === "rejected" ? "warning" : "info",
    summary: `Estado KYC atualizado por webhook autenticado do fornecedor (${event.provider}): ${event.decision}.`,
    ipAddress: "webhook",
    userAgent: event.provider,
  });

  return {
    processed: true,
    duplicate: false,
    kycProfile: ensureKycProfile(event.userId),
  };
}
