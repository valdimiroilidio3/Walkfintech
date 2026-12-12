import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/services/auth.service";
import { issueLoginOtpChallenge } from "@/lib/services/login-otp.service";

export async function POST() {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json(
      { error: "Sessão inválida." },
      { status: 401 },
    );
  }

  const result = await issueLoginOtpChallenge(ctx.user.id, ctx.user.email);
  return NextResponse.json(
    {
      challengeId: result.challengeId,
      expiresAt: result.expiresAt,
      emailSent: result.emailSent,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
