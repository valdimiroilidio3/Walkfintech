import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ONBOARDING_SEEN_COOKIE } from "@/components/auth/auth-helpers";
import { WelcomeScreen } from "@/components/auth/WelcomeScreen";
import { getAuthenticatedContext } from "@/lib/services/auth.service";
import { getServerQuickAccessContext } from "@/lib/services/pin.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Bem-vindo à WALK — WALK Fintech",
  description:
    "A sua carteira digital, mais inteligente. Pague, transfira, receba e controle o seu dinheiro num só lugar.",
};

export default async function BoasVindasPage({
  searchParams,
}: {
  searchParams: Promise<{ replay?: string }>;
}) {
  const ctx = await getAuthenticatedContext();
  if (ctx) {
    redirect(ctx.user.onboardingCompleted ? "/app" : "/onboarding");
  }

  const params = await searchParams;
  const wantsReplay = params?.replay === "1";

  if (!wantsReplay) {
    try {
      const cookieStore = await cookies();
      const onboardingSeen =
        cookieStore.get(ONBOARDING_SEEN_COOKIE)?.value === "1";
      if (onboardingSeen) {
        const quickCtx = await getServerQuickAccessContext();
        redirect(quickCtx ? "/pin" : "/entrar");
      }
    } catch (err) {
      // Rethrow Next.js redirect errors; ignore cookies() outside request scope (e.g. unit tests)
      if (
        err instanceof Error &&
        (err.message.includes("NEXT_REDIRECT") ||
          (err as { digest?: string }).digest?.startsWith("NEXT_REDIRECT"))
      ) {
        throw err;
      }
    }
  }

  return <WelcomeScreen />;
}
