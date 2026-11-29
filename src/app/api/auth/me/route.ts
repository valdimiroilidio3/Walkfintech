import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/api-helpers";

export async function GET(request: NextRequest) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;
  return NextResponse.json(
    { user: auth.user, sessionId: auth.sessionId },
    { headers: { "Cache-Control": "no-store" } }
  );
}
