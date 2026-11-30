import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSafeNextPath } from "@/components/auth/auth-helpers";
import { LoginScreen } from "@/components/auth/LoginScreen";
import { getAuthenticatedContext } from "@/lib/services/auth.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Entrar na WALK — WALK Fintech",
  description:
    "Inicia sessão na tua conta WALK para gerir contas multimoeda, cartões e movimentos.",
};

export default async function EntrarPage({
  searchParams,
}: {
  searchParams: Promise<{ expired?: string; demo?: string; next?: string }>;
}) {
  const params = await searchParams;
  const expired = params?.expired === "1";
  const demo = params?.demo === "1";
  const safeNext = getSafeNextPath(params?.next);

  if (!expired && !demo) {
    const ctx = await getAuthenticatedContext();
    if (ctx) {
      redirect(
        ctx.user.onboardingCompleted ? safeNext || "/app" : "/onboarding"
      );
    }
  }

  return (
    <LoginScreen
      initialExpired={expired}
      initialWantDemo={demo}
      initialNext={safeNext}
    />
  );
}
