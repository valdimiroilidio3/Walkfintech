import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/services/auth.service";
import { transferBetweenBankAndCryptoWallet } from "@/lib/services/mercados.service";

export async function POST(request: Request) {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const direction =
    body?.direction === "deposit" || body?.direction === "withdraw"
      ? body.direction
      : null;
  const amountUsd = Number(body?.amountUsd);

  if (!direction || !Number.isFinite(amountUsd) || amountUsd <= 0) {
    return NextResponse.json(
      { error: "Dados de transferência inválidos." },
      { status: 400 },
    );
  }

  try {
    const portfolio = await transferBetweenBankAndCryptoWallet(ctx.user.id, {
      direction,
      amountUsd,
    });
    return NextResponse.json(
      { portfolio, demoMode: true },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Não foi possível transferir fundos.",
      },
      { status: 400 },
    );
  }
}
