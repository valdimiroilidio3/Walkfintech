import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/api-helpers";
import { listConversations } from "@/lib/services/messages.service";

export async function GET(request: NextRequest) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const q = request.nextUrl.searchParams.get("q") ?? undefined;
  const conversations = listConversations(auth.user.id, q);
  return NextResponse.json({ conversations });
}
