# WALK Fintech — Agent Instructions & Guardrail Table

This repository runs 100% on the local/demo store (`Supabase/PostgreSQL` is intentionally disabled in `src/lib/db/postgres.ts`).

## Rule Table

| Rule | Enforced By |
| --- | --- |
| Do not re-enable or add new Supabase/PostgreSQL dependencies (`@/lib/db/postgres`, `*-pg.service`) | `eslint.config.mjs` (`no-restricted-imports`) & `tests/core-postgres-persistence.test.ts` |
| Guard server-side auth/store lookups in `/entrar`, `/registar`, and `AppLayout` with `try/catch` | `tests/repo-guardrails.test.ts` |
| Keep single-click `"Entrar no App (Modo Demo)"` on `LoginScreen.tsx` without the 4-person demo switcher | `tests/repo-guardrails.test.ts` |
| TypeScript, Vitest suite, and Next.js production build must pass before merge | `.github/workflows/ci.yml` (`npm run typecheck && npm test && npm run build`) |
