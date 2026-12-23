import { NextResponse } from "next/server";
import { resolvePostgresConnectionString } from "@/lib/db/postgres";
import { getAuthenticatedContext } from "@/lib/services/auth.service";
import { resolveQrPayload } from "@/lib/services/qr-pay.service";
import { resolveQrPayloadPg } from "@/lib/services/qr-pay-pg.service";

export async function POST(request: Request) {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const rawPayload = typeof body?.payload === "string" ? body.payload : "";

  try {
    const usePg = Boolean(resolvePostgresConnectionString()) && !ctx.user.email.endsWith("@walk.demo");
    const resolved = usePg
      ? await resolveQrPayloadPg(ctx.user.id, rawPayload)
      : resolveQrPayload(rawPayload, ctx.user.id);
    return NextResponse.json(
      { recipient: resolved },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Código QR inválido.",
      },
      { status: 400 },
    );
  }
}
