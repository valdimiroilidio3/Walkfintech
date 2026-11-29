import { NextRequest, NextResponse } from "next/server";
import {
  guardCsrfAndRateLimit,
  jsonError,
  requireAuth,
} from "@/lib/api-helpers";
import { updateUserProfile } from "@/lib/services/user.service";
import { profileUpdateSchema } from "@/lib/validation";

export async function PATCH(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "profile_update", 25, 60_000);
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = profileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Dados de perfil inválidos.",
        400
      );
    }

    const user = updateUserProfile(auth.user.id, parsed.data);
    return NextResponse.json({ user });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Erro ao atualizar perfil.",
      400
    );
  }
}
