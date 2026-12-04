#!/usr/bin/env node
/**
 * WALK — PostgreSQL migration runner (idempotent, versioned, target-gated).
 *
 * Safety model: the script never applies DDL to a database it has not been
 * told about explicitly. It prints the resolved host/database first, and
 * refuses to write unless `--target=<host>/<db>` matches exactly what the
 * environment resolved. `--dry-run` lists what would be applied and writes
 * nothing.
 *
 * This runner reads ONLY process.env (DATABASE_URL, POSTGRES_URL,
 * SUPABASE_DB_URL). It never parses a .env file itself; if a shell, npm or a
 * sandbox wrapper injects one of those variables, it is still shown and still
 * needs explicit confirmation.
 *
 * Usage (the runner never loads .env by itself — export it explicitly):
 *   set -a; . ./.env; set +a
 *   npm run db:migrate -- --dry-run
 *   npm run db:migrate -- --target=<host>/<db>
 *
 * Or hand Node the file explicitly:
 *   node --env-file=.env scripts/run-postgres-migrations.mjs --dry-run
 */
import pg from "pg";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.resolve(__dirname, "../db/migrations");
const MIGRATION_TABLE = "schema_migrations";

const USAGE = `Uso: npm run db:migrate -- [--dry-run] [--target=<host>/<base>] [--yes]

  --dry-run              Mostra o alvo e as migrações pendentes. Não escreve nada.
  --target=<host>/<base> Confirma o alvo exacto. Obrigatório para aplicar DDL.
  --yes                  Não pedir confirmação interactiva (útil em CI).
  --help                 Mostra esta ajuda.

Resolução da ligação: DATABASE_URL, depois POSTGRES_URL, depois SUPABASE_DB_URL.
O script nunca lê ficheiros .env; só usa variáveis de ambiente já presentes.

Exemplo, carregando o .env de forma explícita:
  set -a; . ./.env; set +a
  npm run db:migrate -- --dry-run`;

const EXIT = {
  ok: 0,
  usage: 64,
  noConnection: 2,
  targetMissing: 3,
  targetMismatch: 4,
  aborted: 5,
  migrationFailed: 1,
};

function fail(code, message) {
  console.error(`\n❌ ${message}`);
  process.exit(code);
}

function parseArgs(argv) {
  const opts = { dryRun: false, target: null, yes: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") opts.help = true;
    else if (arg === "--dry-run") opts.dryRun = true;
    else if (arg === "--yes" || arg === "-y") opts.yes = true;
    else if (arg.startsWith("--target=")) opts.target = arg.slice("--target=".length).trim();
    else if (arg === "--target") {
      const next = argv[i + 1];
      if (!next) fail(EXIT.usage, "--target precisa de um valor no formato <host>/<base>.");
      opts.target = next.trim();
      i += 1;
    } else fail(EXIT.usage, `Argumento desconhecido: ${arg}\n\n${USAGE}`);
  }
  return opts;
}

function resolveConnection() {
  const candidates = [
    ["DATABASE_URL", process.env.DATABASE_URL],
    ["POSTGRES_URL", process.env.POSTGRES_URL],
    ["SUPABASE_DB_URL", process.env.SUPABASE_DB_URL],
  ];
  for (const [name, raw] of candidates) {
    const value = raw?.trim();
    if (!value) continue;
    let parsed;
    try {
      parsed = new URL(value);
    } catch {
      fail(EXIT.noConnection, `${name} tem formato inválido. Nada foi executado.`);
    }
    if (!parsed.protocol.startsWith("postgres")) {
      fail(
        EXIT.noConnection,
        `${name} não usa protocolo postgres:// ou postgresql://. Nada foi executado.`
      );
    }
    const host = parsed.hostname;
    const database = (parsed.pathname || "/").replace(/^\//, "") || "(sem nome)";
    if (!host) fail(EXIT.noConnection, `${name} não tem host. Nada foi executado.`);
    return {
      url: value,
      envName: name,
      host,
      port: parsed.port || "5432",
      database,
      user: parsed.username || "(desconhecido)",
      sslmode: parsed.searchParams.get("sslmode") || "(por omissão)",
      target: `${host}/${database}`,
    };
  }
  fail(
    EXIT.noConnection,
    "Sem DATABASE_URL, POSTGRES_URL ou SUPABASE_DB_URL no ambiente. Nada foi executado.\n" +
      "   (Este script não lê .env: as variáveis têm de estar exportadas no processo.)"
  );
}

function printTarget(conn) {
  console.log("Alvo da ligação");
  console.log(`  variável:   ${conn.envName}`);
  console.log(`  host:       ${conn.host}`);
  console.log(`  porta:      ${conn.port}`);
  console.log(`  base:       ${conn.database}`);
  console.log(`  utilizador: ${conn.user}`);
  console.log(`  sslmode:    ${conn.sslmode}`);
  console.log(`  alvo:       ${conn.target}`);
}

async function askConfirmation(conn) {
  const { createInterface } = await import("node:readline/promises");
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = await rl.question(
      `\nVai aplicar DDL em ${conn.target}. Escreve o alvo para confirmar: `
    );
    return answer.trim() === conn.target;
  } finally {
    rl.close();
  }
}

function listMigrationFiles() {
  return readdirSync(MIGRATIONS_DIR)
    .filter((entry) => entry.endsWith(".sql") && !entry.startsWith("supabase-"))
    .filter((entry) => statSync(path.join(MIGRATIONS_DIR, entry)).isFile())
    .sort((a, b) => a.localeCompare(b))
    .map((entry) => ({
      version: entry.replace(/\.sql$/, ""),
      filePath: path.join(MIGRATIONS_DIR, entry),
    }));
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(USAGE);
    return;
  }

  const conn = resolveConnection();
  printTarget(conn);

  if (opts.dryRun) {
    console.log("\nModo --dry-run: nada será escrito.");
  } else if (!opts.target) {
    console.error("");
    console.error("❌ Alvo não confirmado. Nenhuma migração foi aplicada.");
    console.error(`   Confirma explicitamente com: npm run db:migrate -- --target=${conn.target}`);
    console.error("   Para inspeccionar primeiro:  npm run db:migrate -- --dry-run");
    process.exit(EXIT.targetMissing);
  } else if (opts.target !== conn.target) {
    console.error("");
    console.error("❌ O --target não corresponde ao alvo resolvido. Nenhuma migração foi aplicada.");
    console.error(`   pedido:   ${opts.target}`);
    console.error(`   resolvido: ${conn.target}`);
    process.exit(EXIT.targetMismatch);
  } else if (!opts.yes && process.stdin.isTTY) {
    const confirmed = await askConfirmation(conn);
    if (!confirmed) {
      console.error("❌ Confirmação não corresponde ao alvo. Nenhuma migração foi aplicada.");
      process.exit(EXIT.aborted);
    }
  }

  const pool = new pg.Pool({
    connectionString: conn.url,
    max: opts.dryRun ? 1 : 5,
    idleTimeoutMillis: 15000,
  });
  let client = null;

  try {
    client = await pool.connect();
    await client.query("BEGIN");
    if (opts.dryRun) await client.query("SET TRANSACTION READ ONLY");

    // In --dry-run the transaction is READ ONLY, so never issue DDL here: a
    // CREATE TABLE would fail (or, worse, imply a write on a fresh database).
    let applied = new Set();
    const tableExists = opts.dryRun
      ? (
          await client.query("SELECT to_regclass('public.' || $1) AS reg", [
            MIGRATION_TABLE,
          ])
        ).rows[0].reg !== null
      : true;

    if (!opts.dryRun) {
      await client.query(`
        CREATE TABLE IF NOT EXISTS ${MIGRATION_TABLE} (
          version TEXT PRIMARY KEY,
          applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);
    }

    if (tableExists) {
      const recorded = await client.query(
        `SELECT version FROM ${MIGRATION_TABLE} ORDER BY version`
      );
      applied = new Set(recorded.rows.map((row) => row.version));
    }

    const files = listMigrationFiles();
    const pending = files.filter((file) => !applied.has(file.version));
    const alreadyApplied = files.filter((file) => applied.has(file.version));

    if (alreadyApplied.length > 0) {
      console.log(`\nJá aplicadas (${alreadyApplied.length}): ${alreadyApplied.map((f) => f.version).join(", ")}`);
    }
    if (pending.length === 0) {
      console.log("Pendentes: nenhuma. A base já está migrada.");
    } else {
      console.log(`\nPendentes (${pending.length}):`);
      for (const file of pending) console.log(`  • ${file.version}  (${path.basename(file.filePath)})`);
    }

    if (opts.dryRun) {
      await client.query("ROLLBACK");
      console.log(`\n--dry-run concluído em ${conn.target}: nada foi escrito.`);
      return;
    }

    let migrated = 0;
    for (const file of pending) {
      const sql = readFileSync(file.filePath, "utf8");
      if (!sql.trim()) continue;

      const savepoint = `migrate_${file.version}`;
      await client.query(`SAVEPOINT ${savepoint}`);
      try {
        await client.query(sql);
        await client.query(
          `INSERT INTO ${MIGRATION_TABLE} (version, applied_at) VALUES ($1, DEFAULT)`,
          [file.version]
        );
        console.log(`✅ ${file.version} aplicada`);
        migrated += 1;
      } catch (error) {
        await client.query(`ROLLBACK TO SAVEPOINT ${savepoint}`).catch(() => {});
        console.error(`❌ ${file.version} falhou:`, error instanceof Error ? error.message : error);
        throw new Error(`Migração ${file.version} falhou. O banco não foi alterado.`);
      }
    }

    await client.query("COMMIT");
    console.log(`\nConcluído em ${conn.target}: ${migrated} migração(ões) aplicada(s).`);
  } catch (error) {
    if (client) await client.query("ROLLBACK").catch(() => {});
    console.error("\n❌ Erro:", error instanceof Error ? error.message : error);
    process.exitCode = EXIT.migrationFailed;
  } finally {
    if (client) client.release();
    await pool.end().catch(() => {});
  }
}

main().catch((error) => {
  console.error("❌ Erro fatal:", error instanceof Error ? error.message : error);
  process.exit(EXIT.migrationFailed);
});
