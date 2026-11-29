import { NextRequest, NextResponse } from "next/server";
import { guardCsrfAndRateLimit, requireAuth } from "@/lib/api-helpers";
import {
  listNotifications,
  markNotificationRead,
} from "@/lib/services/user.service";

export async function GET(request: NextRequest) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;
  const data = listNotifications(auth.user.id);
  return NextResponse.json(data);
}

export async function PATCH(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "notif_read", 40, 60_000);
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => ({}))) as { id?: string };
  markNotificationRead(auth.user.id, body.id);
  const data = listNotifications(auth.user.id);
  return NextResponse.json(data);
}
