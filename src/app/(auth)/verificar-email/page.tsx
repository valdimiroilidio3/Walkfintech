import type { Metadata } from "next";
import { VerifyEmailScreen } from "@/components/auth/VerifyEmailScreen";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Verificar e-mail — WALK Fintech",
  description: "Confirmação do endereço de e-mail da tua conta WALK.",
};

export default async function VerificarEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const params = await searchParams;
  return <VerifyEmailScreen initialToken={params?.token || null} />;
}
