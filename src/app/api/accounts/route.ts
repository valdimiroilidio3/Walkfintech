import { NextRequest, NextResponse } from "next/server";
import { requireIdentityAuth } from "@/lib/api-helpers";
import { resolvePostgresConnectionString } from "@/lib/db/postgres";
import { getAccountsForUser } from "@/lib/services/accounts.service";
import { getUserAccountsPg } from "@/lib/services/ledger-pg.service";

export async function GET(request: NextRequest) {
  const auth = await requireIdentityAuth(request);
  if (!auth.ok) return auth.response;

  const accounts = resolvePostgresConnectionString().url
    ? await getUserAccountsPg(auth.user.id)
    : await getAccountsForUser(auth.user.id);
  return NextResponse.json(
    { accounts },
    { headers: { "Cache-Control": "no-store" } }
  );
}
