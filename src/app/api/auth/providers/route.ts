import { NextResponse } from "next/server";
import { getAuthProvidersStatus } from "@/lib/services/oauth.service";

export async function GET() {
  const providers = getAuthProvidersStatus();
  return NextResponse.json(
    { providers },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
