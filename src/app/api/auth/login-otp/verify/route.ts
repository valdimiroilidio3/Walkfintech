import { NextResponse } from "next/server";
import { verifyLoginOtpChallenge } from "@/lib/services/login-otp.service";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const challengeId =
    typeof body?.challengeId === "string" ? body.challengeId : "";
  const code = typeof body?.code === "string" ? body.code : "";

  if (!challengeId || !code) {
    return NextResponse.json(
      { error: "Código de verificação obrigatório." },
      { status: 400 },
    );
  }

  const result = await verifyLoginOtpChallenge(challengeId, code);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json(
    { verified: true },
    { headers: { "Cache-Control": "no-store" } },
  );
}
