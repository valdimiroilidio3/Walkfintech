-- ============================================================================
-- WALK Fintech — Migration 004: legacy account columns must not block inserts
-- ============================================================================
-- 001 created `accounts.label NOT NULL` and `accounts.balance_minor` for an
-- earlier model. The application writes account_number/status/is_primary and
-- keeps balances in the ledger, so those legacy columns must be optional.
-- Non-destructive: no column is dropped and no row is rewritten.
-- ============================================================================

ALTER TABLE accounts ALTER COLUMN label DROP NOT NULL;
ALTER TABLE accounts ALTER COLUMN label SET DEFAULT 'WALK';
ALTER TABLE accounts ALTER COLUMN balance_minor SET DEFAULT 0;
ALTER TABLE accounts ALTER COLUMN is_demo SET DEFAULT TRUE;

-- Transactions created by the app always carry direction/status/amount; the
-- legacy `idempotency_key` uniqueness stays as-is.
ALTER TABLE transactions ALTER COLUMN is_demo SET DEFAULT TRUE;

-- Ledger entries created by the demo flow may target either an owned account
-- or a synthetic system account (treasury, settlement or fee revenue).
ALTER TABLE ledger_entries ALTER COLUMN account_id DROP NOT NULL;
ALTER TABLE ledger_entries ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE ledger_entries ADD COLUMN IF NOT EXISTS system_account_code TEXT;
ALTER TABLE ledger_entries ADD COLUMN IF NOT EXISTS balance_after_minor BIGINT;
