import { NextResponse } from "next/server";
import { resolvePostgresConnectionString } from "@/lib/db/postgres";
import { getAuthenticatedContext } from "@/lib/services/auth.service";
import { cancelQrPaymentRequest } from "@/lib/services/qr-pay.service";
import { cancelQrPaymentRequestPg } from "@/lib/services/qr-pay-pg.service";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const usePg = Boolean(resolvePostgresConnectionString()) && !ctx.user.email.endsWith("@walk.demo");
    const cancelled = usePg
      ? await cancelQrPaymentRequestPg(ctx.user.id, id)
      : cancelQrPaymentRequest(id, ctx.user.id);
    return NextResponse.json(
      { request: cancelled },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Não foi possível cancelar o pedido.",
      },
      { status: 400 },
    );
  }
}
