import { DatabaseSync } from "node:sqlite";
import type {
  D1BindingLike,
  D1PreparedStatementLike,
} from "@/lib/db/d1";

/**
 * Test double for the Cloudflare D1 binding, backed by node:sqlite.
 * Same SQL dialect and async shape, so the real D1 code paths run unmodified.
 */
export function makeFakeD1(): D1BindingLike & { raw: DatabaseSync } {
  const raw = new DatabaseSync(":memory:");

  class FakeStatement implements D1PreparedStatementLike {
    constructor(
      private readonly sql: string,
      private readonly params: unknown[] = []
    ) {}

    bind(...values: unknown[]): D1PreparedStatementLike {
      return new FakeStatement(this.sql, values);
    }

    async first<T = Record<string, unknown>>(): Promise<T | null> {
      const row = raw.prepare(this.sql).get(...(this.params as never[]));
      return (row as T | undefined) ?? null;
    }

    async all<T = Record<string, unknown>>() {
      const rows = raw.prepare(this.sql).all(...(this.params as never[]));
      return { results: rows as T[], success: true };
    }

    async run() {
      const result = /^\s*(select|pragma)/i.test(this.sql)
        ? raw.prepare(this.sql).all(...(this.params as never[]))
        : raw.prepare(this.sql).run(...(this.params as never[]));
      const changes = Array.isArray(result)
        ? result.length
        : Number(result.changes ?? 0);
      return { success: true, meta: { changes } };
    }

    execute() {
      return this.run();
    }
  }

  return {
    raw,
    prepare(sql: string) {
      return new FakeStatement(sql);
    },
    async batch(statements: D1PreparedStatementLike[]) {
      const out = [];
      for (const statement of statements) {
        out.push(await (statement as FakeStatement).execute());
      }
      return out;
    },
  };
}
