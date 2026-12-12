import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/services/auth.service";
import { resolveQrPayload } from "@/lib/services/qr-pay.service";

export async function POST(request: Request) {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const rawPayload = typeof body?.payload === "string" ? body.payload : "";

  try {
    const resolved = resolveQrPayload(rawPayload, ctx.user.id);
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
