import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RegisterScreen } from "@/components/auth/RegisterScreen";
import { getAuthenticatedContext } from "@/lib/services/auth.service";
import { getAuthProvidersStatus } from "@/lib/services/oauth.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Criar conta — WALK Fintech",
  description:
    "Cria a tua conta WALK com Google, Apple ou e-mail e palavra-passe e gere contas em EUR, USD, GBP e MZN.",
};

export default async function RegistarPage() {
  const ctx = await getAuthenticatedContext();
  if (ctx) {
    redirect(ctx.user.onboardingCompleted ? "/app" : "/onboarding");
  }

  const providers = getAuthProvidersStatus();

  return (
    <RegisterScreen
      providers={{
        google: { configured: providers.google.configured },
        apple: { configured: providers.apple.configured },
        email: providers.email,
      }}
    />
  );
}
