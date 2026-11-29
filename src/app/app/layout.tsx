import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AppContextProvider } from "@/components/app/AppContext";
import { AppShell } from "@/components/app/AppShell";
import { getAuthenticatedContext } from "@/lib/services/auth.service";
import { listNotifications } from "@/lib/services/user.service";

export const dynamic = "force-dynamic";

export default async function AuthenticatedAppLayout({
  children,
}: {
  children: ReactNode;
}) {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    redirect("/entrar?expired=1");
  }

  const { unreadCount } = listNotifications(ctx.user.id);

  return (
    <AppContextProvider
      initialUser={ctx.user}
      initialUnreadCount={unreadCount}
    >
      <AppShell>{children}</AppShell>
    </AppContextProvider>
  );
}
