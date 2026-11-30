import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/api-helpers";
import { listLinkedOAuthProviders } from "@/lib/services/oauth.service";

export async function GET(request: NextRequest) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;
  return NextResponse.json(
    {
      user: auth.user,
      sessionId: auth.sessionId,
      linkedProviders: listLinkedOAuthProviders(auth.user.id),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
