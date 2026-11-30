import type { Metadata } from "next";
import { VerifyEmailScreen } from "@/components/auth/VerifyEmailScreen";
import { getAuthenticatedContext } from "@/lib/services/auth.service";
import { getEmailOtpCooldownStatus } from "@/lib/services/email-otp.service";
import { isTransactionalEmailConfigured } from "@/lib/services/email.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Confirmar e-mail — WALK Fintech",
  description:
    "Confirma o teu endereço de e-mail na WALK com o código de verificação ou link seguro.",
};

export default async function VerificarEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; email_status?: string }>;
}) {
  const params = await searchParams;
  const token = params?.token || null;
  const emailStatus =
    params?.email_status === "accepted" || params?.email_status === "failed"
      ? params.email_status
      : undefined;

  if (token) {
    return <VerifyEmailScreen initialToken={token} mode="token" />;
  }

  const ctx = await getAuthenticatedContext();
  if (ctx) {
    const cooldown = getEmailOtpCooldownStatus(ctx.user.id);
    return (
      <VerifyEmailScreen
        mode="otp"
        initialEmail={ctx.user.email}
        initialEmailVerified={ctx.user.emailVerified}
        initialCooldownSeconds={cooldown.cooldownRemainingSeconds}
        transactionalEmailConfigured={isTransactionalEmailConfigured()}
        initialEmailDispatchStatus={emailStatus}
      />
    );
  }

  return <VerifyEmailScreen initialToken={null} mode="token" />;
}
