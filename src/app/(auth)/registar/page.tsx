import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RegisterScreen } from "@/components/auth/RegisterScreen";
import { getAuthenticatedContext } from "@/lib/services/auth.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Criar conta — WALK Fintech",
  description:
    "Cria a tua conta WALK com contas em EUR, USD, GBP e MZN em ambiente de demonstração seguro.",
};

export default async function RegistarPage() {
  const ctx = await getAuthenticatedContext();
  if (ctx) {
    redirect(ctx.user.onboardingCompleted ? "/app" : "/onboarding");
  }

  return <RegisterScreen />;
}
