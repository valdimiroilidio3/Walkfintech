import { NextRequest, NextResponse } from "next/server";
import { guardCsrfAndRateLimit, jsonError } from "@/lib/api-helpers";
import { savePublicContactMessage } from "@/lib/services/user.service";
import { contactFormSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "public_contact", 8, 60_000);
  if (blocked) return blocked;

  try {
    const body = await request.json();
    const parsed = contactFormSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Preenche corretamente o formulário.",
        400
      );
    }

    const saved = savePublicContactMessage(parsed.data);
    return NextResponse.json(
      {
        id: saved.id,
        message: "Mensagem registada com sucesso. A equipa WALK responderá brevemente.",
      },
      { status: 201 }
    );
  } catch {
    return jsonError("Erro ao enviar mensagem de contacto.", 500);
  }
}
