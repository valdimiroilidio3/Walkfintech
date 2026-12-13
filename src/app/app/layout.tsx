import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AppAuthGate } from "@/components/app/AppAuthGate";
import { AppContextProvider } from "@/components/app/AppContext";
import { AppShell } from "@/components/app/AppShell";
import { shouldUseIframeAuthGate } from "@/lib/api-helpers";
import { getAuthenticatedContext } from "@/lib/services/auth.service";
import { listNotifications } from "@/lib/services/user.service";

export const dynamic = "force-dynamic";

export default async function AuthenticatedAppLayout({
  children,
}: {
  children: ReactNode;
}) {
  let ctx = null;
  try {
    ctx = await getAuthenticatedContext();
  } catch (err) {
    console.error(
      "AppLayout auth context error:",
      err instanceof Error ? err.message : "unknown_error",
    );
    ctx = null;
  }
  if (!ctx) {
    const requestHeaders = await headers();
    if (!shouldUseIframeAuthGate(requestHeaders)) {
      redirect("/entrar?expired=1");
    }
    return <AppAuthGate>{children}</AppAuthGate>;
  }

  let unreadCount = 0;
  try {
    unreadCount = listNotifications(ctx.user.id).unreadCount;
  } catch {
    unreadCount = 0;
  }

  return (
    <AppContextProvider
      initialUser={ctx.user}
      initialUnreadCount={unreadCount}
    >
      <AppShell>{children}</AppShell>
    </AppContextProvider>
  );
}
