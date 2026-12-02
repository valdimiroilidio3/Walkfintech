# WALK — Money without borders.

Plataforma fintech global multimoeda (EUR, USD, GBP e MZN), mobile-first, construída com **Next.js App Router**, **React 19**, **TypeScript**, **Tailwind CSS**, **Recharts**, **Framer Motion** e persistência relacional com **ledger contabilístico de dupla entrada** em unidades monetárias mínimas inteiras.

> **Nota de Transparência:** Esta instância opera em **Modo de Demonstração Isolado** com dados sintéticos. Nenhum dinheiro real é movimentado e nenhuma integração bancária, emissora de cartões ou de KYC regulado se encontra ligada.

## Arquitetura & Principais Módulos

- **Website Público (`src/app/(public)/*`)**: Home com simulador de câmbio real, Produto, Contas e Moedas, WALK Card, Pagamentos, Viagens, Segurança, Preços, Sobre, Centro de Ajuda pesquisável, Contacto (persistido no servidor) e documentos legais (Privacidade, Termos, Informação Regulamentar).
- **Autenticação & Onboarding (`src/app/(auth)/*`, `src/app/onboarding`)**:
  - Registo, início de sessão, logout, recuperação de palavra-passe, verificação de e-mail e alteração de palavra-passe.
  - Hashing com `scrypt` + salt único, sessões `HttpOnly` com token SHA-256 revogáveis por dispositivo, preparação WebAuthn/Passkeys, proteção CSRF e rate limiting.
  - Onboarding progressivo em 6 etapas persistidas e retomáveis no servidor.
- **Aplicação Autenticada (`src/app/app/*`)**:
  - Dashboard financeiro 100% derivado do ledger (ocultar/revelar saldos, gráficos Recharts, evolução de saldo, despesas por categoria, receitas vs despesas, distribuição por moeda).
  - Contas multimoeda (`EUR`, `USD`, `GBP`, `MZN`) com saldo contabilístico, pendentes e disponível.
  - Motor de câmbio independente (`src/lib/money.ts`, `src/lib/fx-engine.ts`) em precisão inteira `BigInt`, distinção entre taxa de mercado, taxa WALK e comissão, validade de cotação de 60s e execução idempotente.
  - Transferências com revisão/confirmação, proteção por `Idempotency-Key`, cenários de teste (sucesso, pendente, timeout com reconciliação, falha), pagamentos de serviços e agendamentos, beneficiários CRUD.
  - WALK Card com configurador 3D interativo (WALK Plus, Premium, Dark, Black), bloqueio imediato, limites, controlos de canais e tracking de pedido físico demo (sem nunca expor PAN completo ou CVV).
  - Orçamentos mensais com desdobramento transparente dos movimentos de origem, estatísticas financeiras, viagens/modo viagem, notificações, centro de segurança/auditoria, perfil/exportação JSON e suporte.

## Conta de Demonstração

- **E-mail:** `daniel@walk.demo`
- **Palavra-passe:** `WalkDemo2026!`
- Saldos iniciais sintéticos equilibrados no ledger: `3.250,00 EUR`, `1.100,00 USD`, `750,00 GBP`, `42.000,00 MZN`.

Também podes criar novas contas em `/registar` para percorrer o onboarding completo a partir de saldo `0,00`.

## Base de Dados

- **Desenvolvimento / Demonstração local**: SQLite (`node:sqlite` nativo do Node.js 22) em `.data/walk.db` com transações atómicas `BEGIN IMMEDIATE`, `FOREIGN KEYS` e ledger de dupla entrada (`ledger_entries` com soma zero por operação e moeda).
- **Referência PostgreSQL / Supabase (Produção)**: ver `db/supabase-postgres-schema.sql` com políticas **Row Level Security (RLS)** por utilizador.

## Comandos

```bash
npm install
npm run dev        # Servidor de desenvolvimento em http://0.0.0.0:3000
npm run typecheck  # Verificação estrita TypeScript
npm run lint       # ESLint
npm run test       # Testes unitários e de integração (Vitest)
npm run build      # Build de produção Next.js
```

## Tema & Cor

O **site público é light-only por decisão de marca** — a única exceção é a landing `/`, que é deliberadamente escura. A aplicação autenticada, o login e o onboarding suportam claro e escuro através do `ThemeProvider` (preferência do utilizador, persistida e reversível).

A decisão, as três camadas que a impõem (`data-theme-lock`, script de lock no layout público e `themeColor` por rota) e o caminho previsto para um dark público estão documentados em [`docs/walk-design-system.md`](docs/walk-design-system.md) §6.

## Variáveis de Ambiente

Consulta `.env.example` para a lista completa de variáveis (nenhum segredo é incluído no repositório).
