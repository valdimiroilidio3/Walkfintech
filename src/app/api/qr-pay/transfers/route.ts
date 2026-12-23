import { NextResponse } from "next/server";
import { resolvePostgresConnectionString } from "@/lib/db/postgres";
import { getAuthenticatedContext } from "@/lib/services/auth.service";
import {
  executeQrDemoTransfer,
  type CurrencyCode,
} from "@/lib/services/qr-pay.service";
import { executeQrDemoTransferPg } from "@/lib/services/qr-pay-pg.service";

const ALLOWED_CURRENCIES: CurrencyCode[] = ["EUR", "USD", "GBP", "MZN"];

export async function POST(request: Request) {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const token = typeof body?.token === "string" ? body.token : "";
  const type =
    body?.type === "walk_pay" || body?.type === "walk_request"
      ? body.type
      : null;
  const currency = body?.currency as CurrencyCode;
  const amountCents = Number(body?.amountCents);
  const description =
    typeof body?.description === "string" ? body.description : undefined;
  const idempotencyKey =
    request.headers.get("Idempotency-Key") ||
    (typeof body?.idempotencyKey === "string" ? body.idempotencyKey : undefined);

  if (!token || !type || !ALLOWED_CURRENCIES.includes(currency)) {
    return NextResponse.json(
      { error: "Dados de transferência QR inválidos." },
      { status: 400 },
    );
  }

  try {
    const usePg = Boolean(resolvePostgresConnectionString()) && !ctx.user.email.endsWith("@walk.demo");
    const result = usePg
      ? await executeQrDemoTransferPg(ctx.user.id, {
          token,
          type,
          amountCents,
          currency,
          description,
          idempotencyKey,
        })
      : await executeQrDemoTransfer(ctx.user.id, {
          token,
          type,
          amountCents,
          currency,
          description,
          idempotencyKey,
        });
    return NextResponse.json(
      {
        transfer: result.transfer,
        requestId: result.requestId,
        demoMode: true,
      },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Não foi possível concluir a transferência QR DEMO.",
      },
      { status: 400 },
    );
  }
}
