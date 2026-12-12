import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/services/auth.service";
import {
  buildQrPayloadString,
  getOrCreatePersonalQrToken,
  listUserQrRequests,
} from "@/lib/services/qr-pay.service";

export async function GET() {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const tokenRecord = getOrCreatePersonalQrToken(ctx.user.id);
  const payload = buildQrPayloadString("walk_pay", tokenRecord.token);
  const requests = listUserQrRequests(ctx.user.id).map((r) => ({
    ...r,
    payload: buildQrPayloadString("walk_request", r.token),
  }));

  return NextResponse.json(
    {
      token: tokenRecord.token,
      payload,
      createdAt: tokenRecord.createdAt,
      requests,
      demoMode: true,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
