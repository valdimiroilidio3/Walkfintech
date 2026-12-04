import { resolveDbPath } from "./index";
import { resolvePostgresConnectionString } from "./postgres";

/**
 * Reports where accounts are *actually* stored and whether that store survives
 * a cold start.
 *
 * A configured PostgreSQL URL is not the same thing as an app that uses it.
 * Every service in this codebase still reads and writes SQLite through
 * `getDb()`, so the configured URL is reported as `postgresConfigured` while
 * the active driver stays `sqlite`. Claiming "persistent" on the strength of an
 * env var alone would let registrations succeed on `/tmp` and vanish later.
 *
 * The switch flips only when the async repository is actually selected
 * (`WALK_IDENTITY_STORE=postgres`), never merely because a URL is present.
 */
export type PersistenceDriver = "postgres" | "sqlite";

/**
 * True only when identity reads/writes actually go to PostgreSQL. The switch
 * lives in `identity.service` (`WALK_IDENTITY_STORE=postgres` plus a URL), so
 * an env var alone still cannot make this module claim durability.
 */
export function accountStoreUsesPostgres(): boolean {
  if (process.env.WALK_IDENTITY_STORE !== "postgres") return false;
  return Boolean(resolvePostgresConnectionString().url);
}

/** Env var names that would configure PostgreSQL, in resolution order. */
export const PERSISTENCE_ENV_VARS = [
  "DATABASE_URL",
  "POSTGRES_URL",
  "SUPABASE_DB_URL",
] as const;

export interface PersistenceStatus {
  /** Driver the application actually uses right now. */
  driver: PersistenceDriver;
  /** True when the active driver survives redeploys and cold starts. */
  persistent: boolean;
  /** True when running a Vercel production deployment without durable storage. */
  productionEphemeral: boolean;
  /** Safe, human-readable description without connection strings or paths. */
  detail: string;
  /** Name of the env var that configures PostgreSQL, never its value. */
  envVarName: string | null;
  /** A PostgreSQL URL exists in the environment (it may still be unused). */
  postgresConfigured: boolean;
}

function isVercelProduction(): boolean {
  return (
    process.env.VERCEL === "1" &&
    (process.env.VERCEL_ENV ?? "production") === "production"
  );
}

export function getPersistenceStatus(): PersistenceStatus {
  const { url, envVarName } = resolvePostgresConnectionString();
  const postgresConfigured = Boolean(url);

  if (postgresConfigured && accountStoreUsesPostgres()) {
    return {
      driver: "postgres",
      persistent: true,
      productionEphemeral: false,
      detail: `PostgreSQL persistente via ${envVarName ?? "DATABASE_URL"}.`,
      envVarName,
      postgresConfigured,
    };
  }

  const dbPath = resolveDbPath();
  const ephemeralPath = dbPath === ":memory:" || dbPath.startsWith("/tmp/");
  const productionEphemeral = isVercelProduction();

  let detail: string;
  if (postgresConfigured) {
    detail =
      `PostgreSQL configurado via ${envVarName ?? "DATABASE_URL"}, mas a aplicação ainda ` +
      "não o utiliza: as contas continuam em SQLite e não sobrevivem a um novo arranque.";
  } else if (ephemeralPath) {
    detail =
      "SQLite em armazenamento efémero: as contas não sobrevivem a um novo arranque da instância.";
  } else {
    detail = "SQLite local em disco persistente (apenas desenvolvimento).";
  }

  return {
    driver: "sqlite",
    persistent: !ephemeralPath && !postgresConfigured ? true : false,
    productionEphemeral,
    detail,
    envVarName,
    postgresConfigured,
  };
}

export type AccountPersistenceCheck =
  | { ok: true; status: PersistenceStatus }
  | { ok: false; status: PersistenceStatus; message: string };

/**
 * Guards real account creation. Creating a user on ephemeral storage would
 * succeed at request time and vanish later, which violates the promise a
 * registration flow makes. Preview deployments and local development are not
 * blocked; production can opt out explicitly with
 * `WALK_ALLOW_EPHEMERAL_ACCOUNTS=true` for a short-lived demo.
 */
export function assertAccountPersistence(): AccountPersistenceCheck {
  const status = getPersistenceStatus();
  if (!status.productionEphemeral) return { ok: true, status };
  if (process.env.WALK_ALLOW_EPHEMERAL_ACCOUNTS === "true") {
    return { ok: true, status };
  }

  return {
    ok: false,
    status,
    message: status.postgresConfigured
      ? "O registo de novas contas está indisponível: existe uma base PostgreSQL configurada, mas a aplicação ainda não grava contas nela. Nenhuma conta foi criada para não se perder num novo arranque."
      : "O registo de novas contas está indisponível: este ambiente ainda não tem uma base de dados persistente configurada. Nenhuma conta foi criada.",
  };
}
