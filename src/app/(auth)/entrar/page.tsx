import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSafeNextPath } from "@/components/auth/auth-helpers";
import {
  LoginScreen,
  type PendingOAuthLinkInfo,
} from "@/components/auth/LoginScreen";
import { getAuthenticatedContext } from "@/lib/services/auth.service";
import { getAuthProvidersStatus } from "@/lib/services/oauth.service";
import { getServerQuickAccessContext } from "@/lib/services/pin.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Entrar na WALK — WALK Fintech",
  description:
    "Inicia sessão na tua conta WALK com e-mail, número de telefone ou PIN de acesso rápido.",
};

export default async function EntrarPage({
  searchParams,
}: {
  searchParams: Promise<{
    expired?: string;
    demo?: string;
    next?: string;
    reset_pin?: string;
    oauth_error?: string;
    provider?: string;
    link?: string;
    email?: string;
  }>;
}) {
  const params = await searchParams;
  const expired = params?.expired === "1";
  const demo = params?.demo === "1";
  const resetPin = params?.reset_pin === "1";
  const safeNext = getSafeNextPath(params?.next);
  const oauthError = params?.oauth_error || null;
  const oauthProvider = params?.provider || null;
  const isLink = params?.link === "1";
  const linkEmail = params?.email || null;

  const linkPending: PendingOAuthLinkInfo | null =
    isLink &&
    (oauthProvider === "google" || oauthProvider === "apple") &&
    linkEmail
      ? { provider: oauthProvider, maskedEmail: linkEmail }
      : null;

  if (!expired && !demo && !linkPending && !oauthError && !resetPin) {
    let ctx = null;
    try {
      ctx = await getAuthenticatedContext();
    } catch {
      ctx = null;
    }
    if (ctx) {
      redirect(
        ctx.user.onboardingCompleted ? safeNext || "/app" : "/onboarding"
      );
    }
  }

  let providers: ReturnType<typeof getAuthProvidersStatus> = {
    google: { configured: false, label: "Google" },
    apple: { configured: false, label: "Apple" },
    email: { configured: true, transactionalEmailConfigured: false },
  };
  try {
    providers = getAuthProvidersStatus();
  } catch {
    // Fallback if provider status lookup fails
  }

  let quickCtx = null;
  try {
    quickCtx = await getServerQuickAccessContext();
  } catch {
    quickCtx = null;
  }

  if (quickCtx && !expired && !demo && !linkPending && !oauthError && !resetPin) {
    redirect("/pin");
  }

  return (
    <LoginScreen
      initialExpired={expired}
      initialWantDemo={demo}
      initialResetPin={resetPin}
      initialNext={safeNext}
      initialOAuthError={oauthError}
      initialOAuthProvider={oauthProvider}
      initialLinkPending={linkPending}
      initialHasQuickPin={Boolean(quickCtx)}
      providers={{
        google: { configured: providers.google.configured },
        apple: { configured: providers.apple.configured },
        email: providers.email,
      }}
    />
  );
}
