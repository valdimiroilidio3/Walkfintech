import { NextResponse } from "next/server";
import { resolvePostgresConnectionString } from "@/lib/db/postgres";
import { getAuthenticatedContext } from "@/lib/services/auth.service";
import {
  buildQrPayloadString,
  rotatePersonalQrToken,
} from "@/lib/services/qr-pay.service";
import { rotatePersonalQrTokenPg } from "@/lib/services/qr-pay-pg.service";

export async function POST() {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const usePg = Boolean(resolvePostgresConnectionString()) && !ctx.user.email.endsWith("@walk.demo");
  const tokenRecord = usePg
    ? await rotatePersonalQrTokenPg(ctx.user.id)
    : rotatePersonalQrToken(ctx.user.id);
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
