import { NextResponse } from "next/server";
import { resolvePostgresConnectionString } from "@/lib/db/postgres";
import { getAuthenticatedContext } from "@/lib/services/auth.service";
import {
  buildQrPayloadString,
  createQrPaymentRequest,
  type CurrencyCode,
} from "@/lib/services/qr-pay.service";
import { createQrPaymentRequestPg } from "@/lib/services/qr-pay-pg.service";

const ALLOWED_CURRENCIES: CurrencyCode[] = ["EUR", "USD", "GBP", "MZN"];

export async function POST(request: Request) {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const currency = body?.currency as CurrencyCode;
  if (!ALLOWED_CURRENCIES.includes(currency)) {
    return NextResponse.json({ error: "Moeda inválida." }, { status: 400 });
  }

  const amountCents =
    body?.amountCents === null || body?.amountCents === undefined
      ? null
      : Number(body.amountCents);

  try {
    const usePg = Boolean(resolvePostgresConnectionString()) && !ctx.user.email.endsWith("@walk.demo");
    const record = usePg
      ? await createQrPaymentRequestPg(ctx.user.id, {
          amountCents: amountCents ?? 0,
          currency,
          description: typeof body?.description === "string" ? body.description : undefined,
        })
      : createQrPaymentRequest(ctx.user.id, {
          amountCents,
          currency,
          description: typeof body?.description === "string" ? body.description : null,
        });
    return NextResponse.json(
      {
        request: {
          ...record,
          payload: buildQrPayloadString("walk_request", record.token),
        },
      },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Não foi possível criar o pedido.",
      },
      { status: 400 },
    );
  }
}
