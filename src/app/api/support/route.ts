import { NextRequest, NextResponse } from "next/server";
import {
  guardCsrfAndRateLimit,
  jsonError,
  requireAuth,
} from "@/lib/api-helpers";
import {
  createSupportTicket,
  listSupportTickets,
} from "@/lib/services/user.service";
import { supportTicketSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;
  return NextResponse.json({ tickets: listSupportTickets(auth.user.id) });
}

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "support_ticket", 10, 60_000);
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = supportTicketSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Dados de suporte inválidos.",
        400
      );
    }

    const ticket = createSupportTicket({
      userId: auth.user.id,
      ...parsed.data,
    });
    return NextResponse.json({ ticket }, { status: 201 });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Erro ao registar pedido de suporte.",
      400
    );
  }
}
