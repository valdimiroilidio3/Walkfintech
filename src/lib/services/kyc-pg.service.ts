import { queryPostgres } from "@/lib/db/postgres";
import { getKycProviderConfigStatus } from "@/lib/services/kyc-provider.service";
import { getCountryKycRequirements } from "@/lib/services/kyc.service";
import { AuthError } from "@/lib/services/auth.service";

export async function getKycStatusForUserPg(userId: string) {
  const userRes = await queryPostgres<{
    id: string;
    email: string;
    first_name: string | null;
    last_name: string | null;
    country: string | null;
    kyc_status: string | null;
    email_verified_at: string | null;
  }>(
    `SELECT id, email, first_name, last_name, country, kyc_status, email_verified_at
     FROM users
     WHERE id = $1
     LIMIT 1`,
    [userId],
  );

  const user = userRes.rows[0];
  if (!user) {
    throw new AuthError("user_not_found", "Utilizador não encontrado.", 404);
  }

  const kycRes = await queryPostgres<{
    user_id: string;
    status: string;
    residence_country: string | null;
    full_legal_name: string | null;
    requires_proof_of_address: boolean | null;
    correction_fields: string[] | null;
    updated_at: string | null;
  }>(
    `SELECT user_id, status, residence_country, full_legal_name,
            requires_proof_of_address, correction_fields, updated_at
     FROM kyc_profiles
     WHERE user_id = $1
     LIMIT 1`,
    [userId],
  );

  const kycRow = kycRes.rows[0];
  const residenceCountry = kycRow?.residence_country || user.country || "PT";
  const correctionFields = Array.isArray(kycRow?.correction_fields)
    ? kycRow.correction_fields
    : [];
  const requiresProofOfAddress = Boolean(kycRow?.requires_proof_of_address);

  const requirements = getCountryKycRequirements(residenceCountry, {
    forceProofOfAddress:
      requiresProofOfAddress || correctionFields.includes("proof_of_address"),
  });

  const providerStatus = getKycProviderConfigStatus();
  const status = kycRow?.status || user.kyc_status || "unverified";

  return {
    status,
    emailVerified: Boolean(user.email_verified_at),
    profile: {
      userId: user.id,
      status,
      residenceCountry,
      fullLegalName:
        kycRow?.full_legal_name ||
        [user.first_name, user.last_name].filter(Boolean).join(" ").trim() ||
        user.email,
      requiresProofOfAddress,
      correctionFields,
      updatedAt: kycRow?.updated_at
        ? new Date(kycRow.updated_at).toISOString()
        : new Date().toISOString(),
    },
    documents: [],
    requirements,
    providerStatus,
    checklist: {
      personalInfoComplete: Boolean(kycRow?.full_legal_name),
      identityDocumentUploaded: false,
      selfieUploaded: false,
      proofOfAddressUploaded: false,
      readyToSubmit: Boolean(kycRow?.full_legal_name),
    },
  };
}
