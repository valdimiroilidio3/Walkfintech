import { NextResponse } from "next/server";
import { PERSISTENCE_ENV_VARS, getPersistenceStatus } from "@/lib/db/persistence";

/**
 * Read-only operational probe: says where accounts are stored and whether that
 * storage is durable. It never returns secrets, connection strings or paths.
 */
export async function GET() {
  const persistence = getPersistenceStatus();

  return NextResponse.json(
    {
      persistence: {
        driver: persistence.driver,
        persistent: persistence.persistent,
        productionEphemeral: persistence.productionEphemeral,
        detail: persistence.detail,
        envVarName: persistence.envVarName,
        postgresConfigured: persistence.postgresConfigured,
        requiredEnvVars: PERSISTENCE_ENV_VARS,
      },
      sessionSecretConfigured: (process.env.WALK_SESSION_SECRET?.trim().length ?? 0) >= 16,
      emailConfigured: Boolean(
        process.env.RESEND_API_KEY?.trim() && process.env.RESEND_FROM_EMAIL?.trim()
      ),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
