import { NextResponse } from "next/server";
import { listExchangeRates } from "@/lib/services/fx.service";

export async function GET() {
  const rates = listExchangeRates();
  return NextResponse.json({
    rates,
    isSynthetic: true,
    notice:
      "Taxas de referência sintéticas para ambiente de demonstração WALK (não representam cotações interbancárias em tempo real).",
  });
}
