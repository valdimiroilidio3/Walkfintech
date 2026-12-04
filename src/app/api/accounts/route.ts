import { NextRequest, NextResponse } from "next/server";
import { requireIdentityAuth } from "@/lib/api-helpers";
import { getAccountsForUser } from "@/lib/services/accounts.service";

export async function GET(request: NextRequest) {
  const auth = await requireIdentityAuth(request);
  if (!auth.ok) return auth.response;

  const accounts = await getAccountsForUser(auth.user.id);
  return NextResponse.json(
    { accounts },
    { headers: { "Cache-Control": "no-store" } }
  );
}
