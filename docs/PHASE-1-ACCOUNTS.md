# Fase 0/1 — Contas reais, autenticação e persistência

**Data:** 3 de dezembro de 2026 · **Base:** `002d7fa` (main) · **Produção:** https://walkfintech.vercel.app

## Resumo executivo

A autenticação já é real no código — registo, login, logout, verificação por OTP,
recuperação de palavra-passe, sessões com hash e revogação, CSRF e rate limiting.
O que falha é a **persistência**: em produção tudo vive num SQLite em `/tmp/walk.db`,
que a Vercel apaga com a instância. Um utilizador que se registe hoje perde a conta
quando o contentor reciclar. O PostgreSQL já tem pool (`src/lib/db/postgres.ts`),
migração (`db/migrations/001_initial_schema.sql`) e runner, mas **nenhum serviço o
usa**: todos chamam `getDb()` (SQLite síncrono).

## O que existe hoje

| Área | Estado |
| --- | --- |
| Registo | `POST /api/auth/register` → `registerUser` cria utilizador, 4 contas DEMO, token de verificação e notificação numa transação SQLite. |
| Credenciais | scrypt (N=16384, r=8, p=1, salt 16 B) em `src/lib/security/crypto.ts`; nunca texto simples. |
| Sessões | Token HMAC `v1.<payload>.<sig>`, hash SHA-256 em `sessions`, expiração 12 h / 14 dias, rotação, revogação, cookies HttpOnly + Secure + SameSite=None particionado em HTTPS. |
| Verificação de email | OTP de 6 dígitos com salt + hash, cooldown, tentativas limitadas; link e OTP enviados por Resend (`src/lib/email/*`). |
| Recuperação | Token com hash, 30 min, uso único, revoga sessões e PIN. |
| Proteções | CSRF por Origin, rate limit por IP, mensagens neutras contra enumeração, `requireAuth` no servidor em 41 rotas. |
| Dados | 29 tabelas SQLite (`src/lib/db/schema.ts`), seed DEMO em `src/lib/db/seed.ts`. |
| Testes | 40 ficheiros Vitest, incluindo auth, OAuth, PIN, isolamento e adapter Postgres. |

## O problema crítico

1. `resolveDbPath()` devolve `/tmp/walk.db` quando `VERCEL=1`. `/tmp` é por
   instância e efémero: contas, sessões, OTPs e resets desaparecem.
2. `getSessionByRawToken` tem um fallback "stateless" que recria a sessão a partir
   do token assinado — mas **só se o utilizador existir na base local**. Em
   produção um utilizador real deixa de existir, portanto o fallback não o salva.
3. `postgres.ts`, `queryPostgres` e `withPostgresTransaction` só são usados por
   testes; a migração 001 não corresponde ao modelo da aplicação (sem
   preferências, verificação, OTP, OAuth, passkeys, PIN).
4. O seed DEMO recria a conta de demonstração em cada instância, o que mascara o
   problema nos testes manuais com `daniel@walk.demo`.

## Segurança verificada em produção

- Token de sessão re-assinado com o segredo de fallback público (`walk-demo-preview-session-signing-key-v1`)
  foi rejeitado com 401; a sessão legítima devolveu 200. `WALK_SESSION_SECRET` está definido.
- `GET /api/auth/me` sem cookie devolve 401; `/app/transferencias` sem sessão redireciona para `/entrar`.
- O estado do envio de email é reportado honestamente (`accepted` / `failed` / `unconfigured`).

## Decisão de arquitetura

**PostgreSQL (Supabase) como única base de produção, com repositório assíncrono.**
SQLite mantém-se apenas para desenvolvimento local e testes.

Porque não uma migração parcial só de identidade: as tabelas financeiras
(`accounts`, `transactions`, `ledger_entries`, `cards`) têm chaves estrangeiras para
`users`. Separar identidade e finanças entre duas bases quebra a integridade
referencial e faria os saldos DEMO desaparecerem na mesma. A migração é do
conjunto, feita por domínios, mantendo o modo DEMO financeiro.

## Implementado nesta alteração

- `src/lib/db/persistence.ts` — deteta o driver real e se o armazenamento sobrevive a
  um arranque; `assertAccountPersistence()` bloqueia registo em produção efémera.
- `POST /api/auth/register` devolve **503 `PERSISTENCE_NOT_CONFIGURED`** antes de
  criar qualquer conta quando não há base persistente (escape temporário:
  `WALK_ALLOW_EPHEMERAL_ACCOUNTS=true`; previews não são bloqueados).
- `GET /api/health/persistence` — diagnóstico sem segredos: driver, persistência,
  segredo de sessão configurado, email configurado (`no-store`).
- `db/migrations/002_accounts_auth.sql` — migração idempotente do domínio de
  identidade (preferências, sessões, verificação, OTP, resets, eventos de
  segurança, OAuth, passkeys, PIN) com índices e unicidade de email em `lower(email)`.
- `npm run db:migrate` — runner existente, agora exposto no `package.json`.
- `.env.example` — `DATABASE_URL` obrigatório em produção, com o escape de demo.

## O que falta (bloqueado por credenciais)

1. **Base de dados**: criar o projeto Supabase/Postgres e definir `DATABASE_URL` na
   Vercel (Production e Preview). Sem isto o registo fica bloqueado por desenho.
2. **Migrações**: `npm run db:migrate` contra a base real (001 + 002).
3. **Camada de dados assíncrona**: converter os 14 serviços (80 chamadas `getDb()`)
   e as 41 rotas (`requireAuth` → assíncrono) para o repositório Postgres, com
   paridade de comportamento e testes de isolamento.
4. **Sessões**: remover o fallback stateless quando a base for persistente.
5. **Verificação em produção**: registo → email → confirmação → logout → login
   noutro dispositivo, com dados a sobreviver a um novo deployment.

## Critérios de aceitação

| # | Critério | Estado |
| --- | --- | --- |
| 1 | Conta real persistida | ❌ bloqueado por `DATABASE_URL` |
| 2 | Email único garantido pela base | ✅ SQLite `UNIQUE`; ✅ migração 002 (`lower(email)`) |
| 3 | Palavras-passe nunca em texto simples | ✅ scrypt com salt |
| 4 | Login valida credenciais reais | ✅ local; produção só sobrevive à instância |
| 5 | Sessão persiste e termina em segurança | ✅ dentro da instância; ❌ entre instâncias |
| 6 | Recuperação segura | ✅ implementada (token com hash, uso único) |
| 7 | Isolamento entre utilizadores | ✅ por `user_id` da sessão + testes; validar após migração |
| 8 | Operações financeiras em DEMO | ✅ inalterado |
| 9 | Testes de auth/autorização | ✅ suite existente + `persistence-guard` |
| 10 | Compila e funciona com configuração documentada | ✅ build/typecheck; ❌ produção sem base |

## Variáveis necessárias

| Variável | Obrigatória | Efeito |
| --- | --- | --- |
| `DATABASE_URL` | produção | Ativa PostgreSQL persistente (pooled URI do Supabase). |
| `WALK_SESSION_SECRET` | produção | 32+ bytes; assina sessões. Já configurado. |
| `NEXT_PUBLIC_APP_URL` / `WALK_APP_URL` | produção | Origem canónica para links de email/ OAuth. |
| `RESEND_API_KEY` / `RESEND_FROM_EMAIL` | verificação | Envio real de OTP e recuperação. |
| `WALK_ALLOW_EPHEMERAL_ACCOUNTS` | nunca em produção | Escape temporário que permite contas efémeras. |

## Riscos e limitações

- Enquanto `DATABASE_URL` não existir, **o registo em produção responde 503**: é
  intencional, para não prometer contas que se perdem.
- A migração 001 é uma referência simplificada; a 002 aproxima o esquema da
  aplicação, mas a paridade completa (contas, cartões, ledger) exige migrações
  adicionais na fase seguinte.
- O fallback stateless de sessões continua ativo e deve ser removido quando a base
  for persistente.
- Nada nesta alteração foi validado contra um PostgreSQL real nem em produção.
