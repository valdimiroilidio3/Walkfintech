import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/services/auth.service";
import {
  executeDemoMarketOrder,
  getUserDemoPortfolio,
} from "@/lib/services/mercados.service";

export async function GET() {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const portfolio = await getUserDemoPortfolio(ctx.user.id);
  return NextResponse.json(portfolio, {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request) {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const symbol = typeof body?.symbol === "string" ? body.symbol.toUpperCase() : "";
  const side = body?.side === "buy" || body?.side === "sell" ? body.side : null;
  const orderType =
    body?.orderType === "market" || body?.orderType === "limit"
      ? body.orderType
      : "market";
  const quantity = Number(body?.quantity);
  const limitPriceUsd =
    body?.limitPriceUsd !== undefined ? Number(body.limitPriceUsd) : undefined;
  const idempotencyKey =
    request.headers.get("Idempotency-Key") ||
    (typeof body?.idempotencyKey === "string" ? body.idempotencyKey : undefined);

  if (!symbol || !side || !Number.isFinite(quantity) || quantity <= 0) {
    return NextResponse.json(
      { error: "Dados de ordem DEMO inválidos." },
      { status: 400 },
    );
  }

  try {
    const order = await executeDemoMarketOrder(ctx.user.id, {
      symbol,
      side,
      orderType,
      quantity,
      limitPriceUsd,
      idempotencyKey,
    });
    const portfolio = await getUserDemoPortfolio(ctx.user.id);
    return NextResponse.json(
      { order, portfolio, demoMode: true },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Não foi possível executar a ordem DEMO.",
      },
      { status: 400 },
    );
  }
}
