import { NextRequest, NextResponse } from "next/server";
import { guardCsrfAndRateLimit, requireIdentityAuth } from "@/lib/api-helpers";
import {
  listNotificationsForStore,
  markNotificationReadForStore,
} from "@/lib/services/user.service";

export async function GET(request: NextRequest) {
  const auth = await requireIdentityAuth(request);
  if (!auth.ok) return auth.response;
  const data = await listNotificationsForStore(auth.user.id);
  return NextResponse.json(data);
}

export async function PATCH(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "notif_read", 40, 60_000);
  if (blocked) return blocked;

  const auth = await requireIdentityAuth(request);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => ({}))) as { id?: string };
  await markNotificationReadForStore(auth.user.id, body.id);
  const data = await listNotificationsForStore(auth.user.id);
  return NextResponse.json(data);
}
