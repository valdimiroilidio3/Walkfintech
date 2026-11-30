import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PinSetupScreen } from "@/components/auth/PinSetupScreen";
import {
  getAuthenticatedContext,
  listWebAuthnCredentials,
} from "@/lib/services/auth.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Configurar PIN de 4 dígitos — WALK Fintech",
  description:
    "Define e confirma o teu PIN de acesso rápido de 4 dígitos protegido no servidor.",
};

export default async function ConfigurarPinPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string }>;
}) {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    redirect("/entrar?next=/configurar-pin");
  }

  const params = await searchParams;
  const firstName = ctx.user.fullName.trim().split(/\s+/)[0] || "Cliente";
  const passkeys = listWebAuthnCredentials(ctx.user.id);
  const returnHref =
    params?.from === "seguranca"
      ? "/app/seguranca"
      : ctx.user.onboardingCompleted
        ? "/app"
        : "/onboarding";

  return (
    <PinSetupScreen
      userFirstName={firstName}
      alreadyHasBiometrics={passkeys.length > 0}
      returnHref={returnHref}
    />
  );
}
