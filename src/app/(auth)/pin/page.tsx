import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PinAccessScreen } from "@/components/auth/PinAccessScreen";
import { getAuthenticatedContext } from "@/lib/services/auth.service";
import { getServerQuickAccessContext } from "@/lib/services/pin.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Entrar com PIN — WALK Fintech",
  description:
    "Desbloqueia rapidamente a tua conta WALK com o teu PIN de 4 dígitos ou biometria configurada neste dispositivo.",
};

export default async function PinAccessPage() {
  const ctx = await getAuthenticatedContext();
  if (ctx) {
    redirect(ctx.user.onboardingCompleted ? "/app" : "/onboarding");
  }

  const quickAccess = await getServerQuickAccessContext();

  return <PinAccessScreen initialQuickAccess={quickAccess} />;
}
