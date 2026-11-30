import type { Metadata } from "next";
import { RecoverPasswordScreen } from "@/components/auth/RecoverPasswordScreen";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Recuperar palavra-passe — WALK Fintech",
  description:
    "Solicita a recuperação segura da tua palavra-passe WALK sem expor dados da conta.",
};

export default async function RecuperarPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const params = await searchParams;
  return <RecoverPasswordScreen initialToken={params?.token || ""} />;
}
