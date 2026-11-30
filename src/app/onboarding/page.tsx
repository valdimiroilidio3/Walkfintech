import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { IdentityOnboardingFlow } from "@/components/onboarding/IdentityOnboardingFlow";
import { getAuthenticatedContext } from "@/lib/services/auth.service";
import { getKycStatusForUser } from "@/lib/services/kyc.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Verificação de Identidade e Onboarding — WALK Fintech",
  description:
    "Completa a confirmação de e-mail, dados pessoais e verificação de identidade na WALK.",
};

export default async function OnboardingPage() {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    redirect("/entrar?expired=1&next=/onboarding");
  }

  const kycStatus = getKycStatusForUser(ctx.user.id);

  return <IdentityOnboardingFlow initialData={kycStatus} />;
}
