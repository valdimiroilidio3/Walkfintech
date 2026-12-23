import { NextResponse } from "next/server";
import { resolvePostgresConnectionString } from "@/lib/db/postgres";
import { getAuthenticatedContext } from "@/lib/services/auth.service";
import {
  buildQrPayloadString,
  getOrCreatePersonalQrToken,
  listUserQrRequests,
} from "@/lib/services/qr-pay.service";
import {
  getOrCreatePersonalQrTokenPg,
  listUserQrRequestsPg,
} from "@/lib/services/qr-pay-pg.service";

export async function GET() {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const usePg = Boolean(resolvePostgresConnectionString()) && !ctx.user.email.endsWith("@walk.demo");
  const tokenRecord = usePg
    ? await getOrCreatePersonalQrTokenPg(ctx.user.id)
    : getOrCreatePersonalQrToken(ctx.user.id);
  const payload = buildQrPayloadString("walk_pay", tokenRecord.token);
  const requestsRaw = usePg
    ? await listUserQrRequestsPg(ctx.user.id)
    : listUserQrRequests(ctx.user.id);
  const requests = requestsRaw.map((r) => ({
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
