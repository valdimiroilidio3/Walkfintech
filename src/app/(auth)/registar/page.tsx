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
  let ctx: Awaited<ReturnType<typeof getAuthenticatedContext>> = null;
  try {
    ctx = await getAuthenticatedContext();
  } catch {
    ctx = null;
  }
  if (ctx) {
    redirect(ctx.user.onboardingCompleted ? "/app" : "/onboarding");
  }

  let providers = {
    google: { configured: false },
    apple: { configured: false },
    email: { configured: true as const, transactionalEmailConfigured: false },
  };
  try {
    const p = getAuthProvidersStatus();
    providers = {
      google: { configured: p.google.configured },
      apple: { configured: p.apple.configured },
      email: p.email,
    };
  } catch {
    // fallback to email-only
  }

  return <RegisterScreen providers={providers} />;
}
