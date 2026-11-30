import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSafeNextPath } from "@/components/auth/auth-helpers";
import {
  LoginScreen,
  type PendingOAuthLinkInfo,
} from "@/components/auth/LoginScreen";
import { getAuthenticatedContext } from "@/lib/services/auth.service";
import { getAuthProvidersStatus } from "@/lib/services/oauth.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Entrar na WALK — WALK Fintech",
  description:
    "Inicia sessão na tua conta WALK com Google, Apple ou e-mail e palavra-passe para gerir contas multimoeda, cartões e movimentos.",
};

export default async function EntrarPage({
  searchParams,
}: {
  searchParams: Promise<{
    expired?: string;
    demo?: string;
    next?: string;
    oauth_error?: string;
    provider?: string;
    link?: string;
    email?: string;
  }>;
}) {
  const params = await searchParams;
  const expired = params?.expired === "1";
  const demo = params?.demo === "1";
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

  if (!expired && !demo && !linkPending && !oauthError) {
    const ctx = await getAuthenticatedContext();
    if (ctx) {
      redirect(
        ctx.user.onboardingCompleted ? safeNext || "/app" : "/onboarding"
      );
    }
  }

  const providers = getAuthProvidersStatus();

  return (
    <LoginScreen
      initialExpired={expired}
      initialWantDemo={demo}
      initialNext={safeNext}
      initialOAuthError={oauthError}
      initialOAuthProvider={oauthProvider}
      initialLinkPending={linkPending}
      providers={{
        google: { configured: providers.google.configured },
        apple: { configured: providers.apple.configured },
        email: providers.email,
      }}
    />
  );
}
