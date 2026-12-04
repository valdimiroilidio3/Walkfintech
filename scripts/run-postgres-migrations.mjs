#!/usr/bin/env node
/**
 * WALK — PostgreSQL migration runner (idempotent, versioned).
 *
 * Reads DATABASE_URL / POSTGRES_URL / SUPABASE_DB_URL, connects once per run,
 * and applies every pending migration SQL from db/migrations in ascending
 * filename order. Each file is run in its own transaction, and a failed run
 * does not leave a marker. Safe to call from CI, Vercel remote builds, and
 * manual ops.
 */
import pg from "pg";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.resolve(__dirname, "../db/migrations");
const MIGRATION_TABLE = "schema_migrations";

/**
 * Next.js loads .env files on its own; this standalone script does not. Load
 * the same files (values already in the shell win) so `npm run db:migrate`
 * picks up the DATABASE_URL / POSTGRES_URL written by `extraorbital provision`.
 */
function loadEnvFiles() {
  if (typeof process.loadEnvFile !== "function") return;
  for (const file of [".env.local", ".env"]) {
    try {
      process.loadEnvFile(file);
    } catch {
      // missing file is fine: the shell may already carry the URL
    }
  }
}

function envVarCandidates() {
  return [
    { name: "DATABASE_URL", value: process.env.DATABASE_URL },
    { name: "POSTGRES_URL", value: process.env.POSTGRES_URL },
    { name: "SUPABASE_DB_URL", value: process.env.SUPABASE_DB_URL },
  ];
}

async function connectionString() {
  loadEnvFiles();
  for (const candidate of envVarCandidates()) {
    const value = candidate.value?.trim();
    if (!value) continue;
    try {
      const parsed = new URL(value);
      if (!parsed.protocol.startsWith("postgres")) {
        console.error(`❌ ${candidate.name} não tem protocolo postgres:// ou postgresql://.`);
        continue;
      }
      return { url: value, envName: candidate.name };
    } catch {
      console.error(`❌ ${candidate.name} tem formato inválido.`);
    }
  }
  return null;
}

function escapeLiteral(literal) {
  return "'" + literal.replace(/'/g, "''") + "'";
}

async function run() {
  const conn = await connectionString();
  if (!conn) {
    console.error("❌ Sem DATABASE_URL / POSTGRES_URL / SUPABASE_DB_URL configurado.");
    console.error("   Este script é para produção/staging com PostgreSQL/Supabase.");
    console.error("   Para calcular o esquema local basta `npm run build`.");
    process.exit(2);
  }

  console.log(`Conectando ao PostgreSQL via ${conn.envName}…`);
  const pool = new pg.Pool({ connectionString: conn.url, max: 5, idleTimeoutMillis: 15000 });
  let client = null;
  try {
    client = await pool.connect();
    await client.query("BEGIN");

    // Ensure migrations table exists
    await client.query(`
      CREATE TABLE IF NOT EXISTS ${MIGRATION_TABLE} (
        version TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    const rows = await client.query(
      `SELECT version FROM ${MIGRATION_TABLE} ORDER BY version`
    );
    const applied = new Set(rows.rows.map((r) => r.version));

    const fileEntries = readdirSync(MIGRATIONS_DIR);
    const sqlFiles = [];
    for (const entry of fileEntries) {
      const filePath = path.join(MIGRATIONS_DIR, entry);
      const stat = statSync(filePath);
      if (!stat.isFile()) continue;
      if (!entry.endsWith(".sql")) continue;
      // Skip non-migration references like Supabase schema notes
      if (entry.startsWith("supabase-")) continue;
      sqlFiles.push(filePath);
    }

    sqlFiles.sort((a, b) => {
      const nameA = path.basename(a, ".sql");
      const nameB = path.basename(b, ".sql");
      return nameA.localeCompare(nameB);
    });

    let migrated = 0;
    for (const filePath of sqlFiles) {
      const version = path.basename(filePath, ".sql");

      if (applied.has(version)) {
        console.log(`⏭ ${version} já aplicada`);
        continue;
      }

      const sql = readFileSync(filePath, "utf8");
      if (!sql.trim()) {
        console.log(`⏭ ${version} está vazia — ignorada`);
        continue;
      }

      // Run each migration file in its own transaction
      await client.query("SAVEPOINT migrate_" + version);
      try {
        await client.query(sql);
        await client.query(
          `INSERT INTO ${MIGRATION_TABLE} (version, applied_at) VALUES (${escapeLiteral(version)}, DEFAULT) ON CONFLICT (version) DO NOTHING`
        );
        console.log(`✅ ${version} aplicada`);
        migrated++;
      } catch (err) {
        await client.query("ROLLBACK TO SAVEPOINT migrate_" + version).catch(() => {});
        console.error(`❌ ${version} falhou:`, err instanceof Error ? err.message : err);
        throw new Error(`Migração ${version} falhou. O banco não foi alterado.`);
      }
    }

    await client.query("COMMIT");
    console.log(`\nConcluído: ${migrated} migração(ões) aplicada(s).`);
  } catch (err) {
    if (client) {
      try {
        await client.query("ROLLBACK");
      } catch {
        // ignore: the transaction may already be gone
      }
    }
    throw err;
  } finally {
    if (client) client.release();
    await pool.end();
  }
}

run().catch((err) => {
  console.error("❌ Erro fatal:", err instanceof Error ? err.message : err);
  process.exit(1);
});
