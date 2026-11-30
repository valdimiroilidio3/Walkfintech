import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { WelcomeScreen } from "@/components/auth/WelcomeScreen";
import { getAuthenticatedContext } from "@/lib/services/auth.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Bem-vindo à WALK — WALK Fintech",
  description:
    "O teu dinheiro. Mais controlo. Mais possibilidades. Cria a tua conta WALK ou inicia sessão.",
};

export default async function BoasVindasPage() {
  const ctx = await getAuthenticatedContext();
  if (ctx) {
    redirect(ctx.user.onboardingCompleted ? "/app" : "/onboarding");
  }

  return <WelcomeScreen />;
}
