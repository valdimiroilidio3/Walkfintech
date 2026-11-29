import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/api-helpers";
import { getUserAccounts } from "@/lib/services/ledger.service";

export async function GET(request: NextRequest) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const accounts = getUserAccounts(auth.user.id);
  return NextResponse.json({ accounts });
}
