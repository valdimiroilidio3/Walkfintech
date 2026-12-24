import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from "pg";

export interface DatabaseEnvValidation {
  valid: boolean;
  driver: "postgres" | "sqlite";
  envVarName: string | null;
  reason?: string;
}

const globalForPg = globalThis as unknown as {
  __walkPgPool?: Pool;
};

function assertServerOnly(): void {
  if (typeof window !== "undefined") {
    throw new Error("Database access is forbidden in browser/client-side code.");
  }
}

export function resolvePostgresConnectionString(): {
  url: string | null;
  envVarName: string | null;
} {
  assertServerOnly();
  const candidates = ["DATABASE_URL", "POSTGRES_URL", "SUPABASE_DB_URL"] as const;
  for (const name of candidates) {
    const val = process.env[name]?.trim();
    if (val && !val.includes(".postgresql")) {
      return { url: val, envVarName: name };
    }
  }
  return { url: null, envVarName: null };
}

export function validateDatabaseEnv(): DatabaseEnvValidation {
  assertServerOnly();
  const { url, envVarName } = resolvePostgresConnectionString();
  const isVercelProd = process.env.VERCEL === "1" && process.env.VERCEL_ENV === "production";

  if (!url) {
    if (isVercelProd) {
      return {
        valid: false,
        driver: "postgres",
        envVarName: null,
        reason: "Missing DATABASE_URL or POSTGRES_URL in production environment.",
      };
    }
    return {
      valid: true,
      driver: "sqlite",
      envVarName: null,
    };
  }

  try {
    const parsed = new URL(url);
    if (!parsed.protocol.startsWith("postgres")) {
      return {
        valid: false,
        driver: "postgres",
        envVarName,
        reason: `Invalid protocol in ${envVarName}: expected postgres:// or postgresql://`,
      };
    }
  } catch {
    return {
      valid: false,
      driver: "postgres",
      envVarName,
      reason: `Malformed connection URL in ${envVarName}.`,
    };
  }

  return {
    valid: true,
    driver: "postgres",
    envVarName,
  };
}

export function getPostgresPool(): Pool {
  assertServerOnly();
  if (globalForPg.__walkPgPool) {
    return globalForPg.__walkPgPool;
  }

  const { url, envVarName } = resolvePostgresConnectionString();
  if (!url) {
    throw new Error(
      "PostgreSQL connection string is not configured. Set DATABASE_URL or POSTGRES_URL."
    );
  }

  const useSsl =
    process.env.PGSSLMODE !== "disable" &&
    (process.env.NODE_ENV === "production" ||
      process.env.VERCEL === "1" ||
      url.includes("supabase.co") ||
      url.includes("sslmode=require"));

  const cleanUrl = url
    .replace(/([?&])sslmode=[^&]*(&?)/gi, (_m, p1, p2) =>
      p1 === "?" && p2 ? "?" : p2 ? p1 : "",
    )
    .replace(/[?&]$/, "");

  const pool = new Pool({
    connectionString: cleanUrl,
    max: process.env.VERCEL === "1" ? 5 : 10,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 20_000,
    ssl: useSsl ? { rejectUnauthorized: process.env.PGSSL_REJECT_UNAUTHORIZED === "true" } : undefined,
  });

  pool.on("error", (err) => {
    console.error(`[pg-pool:${envVarName ?? "unknown"}] Unexpected idle client error:`, err.message);
  });

  globalForPg.__walkPgPool = pool;
  return pool;
}

export async function queryPostgres<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<QueryResult<T>> {
  const pool = getPostgresPool();
  return pool.query<T>(text, params);
}

export async function withPostgresTransaction<T>(
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const pool = getPostgresPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function closePostgresPool(): Promise<void> {
  if (globalForPg.__walkPgPool) {
    await globalForPg.__walkPgPool.end();
    globalForPg.__walkPgPool = undefined;
  }
}
