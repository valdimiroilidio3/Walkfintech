import { NextRequest, NextResponse } from "next/server";
import {
  guardCsrfAndRateLimit,
  jsonError,
  requireAuth,
} from "@/lib/api-helpers";
import {
  getConversationWithMessages,
  sendMessage,
} from "@/lib/services/messages.service";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ contactId: string }> }
) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const { contactId } = await context.params;
  const data = getConversationWithMessages(auth.user.id, contactId);
  if (!data) {
    return jsonError("Contacto não encontrado.", 404);
  }

  return NextResponse.json(data);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ contactId: string }> }
) {
  const blocked = guardCsrfAndRateLimit(request, "message_send", 60, 60_000);
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const { contactId } = await context.params;

  try {
    const raw = (await request.json()) as {
      body?: unknown;
      clientMessageId?: unknown;
      relatedTransferId?: unknown;
    };

    const bodyText = typeof raw.body === "string" ? raw.body : "";
    const clientMessageId =
      typeof raw.clientMessageId === "string" ? raw.clientMessageId : undefined;
    const relatedTransferId =
      typeof raw.relatedTransferId === "string"
        ? raw.relatedTransferId
        : undefined;

    const result = sendMessage({
      userId: auth.user.id,
      contactId,
      body: bodyText,
      clientMessageId,
      relatedTransferId,
    });

    if (!result.ok) {
      return jsonError(result.error, result.status);
    }

    return NextResponse.json(
      {
        message: result.message,
        deduplicated: result.deduplicated,
      },
      { status: result.deduplicated ? 200 : 201 }
    );
  } catch {
    return jsonError("Pedido inválido.", 400);
  }
}
