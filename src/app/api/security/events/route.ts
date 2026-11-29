import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/api-helpers";
import {
  listAuditEvents,
  listSecurityEvents,
} from "@/lib/services/user.service";

export async function GET(request: NextRequest) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  return NextResponse.json({
    securityEvents: listSecurityEvents(auth.user.id),
    auditEvents: listAuditEvents(auth.user.id),
  });
}
