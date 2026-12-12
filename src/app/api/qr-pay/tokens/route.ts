import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/services/auth.service";
import {
  buildQrPayloadString,
  rotatePersonalQrToken,
} from "@/lib/services/qr-pay.service";

export async function POST() {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const tokenRecord = rotatePersonalQrToken(ctx.user.id);
  const payload = buildQrPayloadString("walk_pay", tokenRecord.token);

  return NextResponse.json(
    {
      token: tokenRecord.token,
      payload,
      createdAt: tokenRecord.createdAt,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
