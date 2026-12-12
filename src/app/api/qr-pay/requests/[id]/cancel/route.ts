import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/services/auth.service";
import { cancelQrPaymentRequest } from "@/lib/services/qr-pay.service";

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
    const cancelled = cancelQrPaymentRequest(id, ctx.user.id);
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
