-- ============================================================================
-- WALK Fintech — Migration 003: align PostgreSQL with the application model
-- ============================================================================
-- 001 was written against an earlier model (balance_minor/label/iban accounts,
-- a reduced transactions table). The application writes account_number / status
-- / is_primary, richer transaction fields, and several tables 001 never created.
-- This migration is strictly additive and idempotent: no DROP, no data loss.
-- ============================================================================

-- ------------------------------- accounts ---------------------------------
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS account_number TEXT;
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active';
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS is_primary BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE accounts
   SET account_number = 'WALK-' || upper(substr(replace(id, '-', ''), 1, 12))
 WHERE account_number IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS ux_accounts_account_number ON accounts (account_number);
CREATE INDEX IF NOT EXISTS idx_accounts_user_status ON accounts (user_id, status);

-- ----------------------------- transactions -------------------------------
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS category TEXT;
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS title TEXT;
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS card_id TEXT;
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS fx_quote_id TEXT;
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS fx_rate_applied TEXT;
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS is_simulated BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS metadata_json TEXT;
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE UNIQUE INDEX IF NOT EXISTS ux_transactions_reference ON transactions (reference);

-- ----------------------------- beneficiaries ------------------------------
ALTER TABLE beneficiaries ADD COLUMN IF NOT EXISTS bank_name TEXT;
ALTER TABLE beneficiaries ADD COLUMN IF NOT EXISTS account_identifier TEXT;
ALTER TABLE beneficiaries ADD COLUMN IF NOT EXISTS country TEXT;
ALTER TABLE beneficiaries ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE beneficiaries ADD COLUMN IF NOT EXISTS is_favorite BOOLEAN NOT NULL DEFAULT FALSE;

-- -------------------------------- cards -----------------------------------
CREATE TABLE IF NOT EXISTS cards (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  holder_name TEXT NOT NULL,
  tier TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'virtual',
  network TEXT NOT NULL DEFAULT 'visa',
  card_function TEXT NOT NULL DEFAULT 'debit',
  plan_tier TEXT NOT NULL DEFAULT 'standard',
  color_preset TEXT NOT NULL DEFAULT 'classic_forest',
  custom_text TEXT,
  custom_icon TEXT,
  custom_icon_position TEXT NOT NULL DEFAULT 'top-right',
  custom_image_data TEXT,
  custom_image_opacity INTEGER NOT NULL DEFAULT 85,
  studio_design_json TEXT,
  studio_draft_json TEXT,
  design_status TEXT NOT NULL DEFAULT 'default',
  design_updated_at TIMESTAMPTZ,
  disposable_uses_count INTEGER NOT NULL DEFAULT 0,
  issuance_fee_paid_minor BIGINT NOT NULL DEFAULT 0,
  issuance_tx_id TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  last4 TEXT NOT NULL,
  expiry_display TEXT NOT NULL,
  material TEXT NOT NULL,
  accent TEXT NOT NULL,
  monthly_limit_minor BIGINT NOT NULL DEFAULT 0,
  daily_limit_minor BIGINT NOT NULL DEFAULT 0,
  online_payments_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  international_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  contactless_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  atm_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  order_status TEXT,
  shipping_city TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_cards_user ON cards (user_id);

-- ----------------------------- notifications ------------------------------
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  read_at TIMESTAMPTZ,
  action_href TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON notifications (user_id, created_at DESC);

-- ------------------------------ audit_events ------------------------------
CREATE TABLE IF NOT EXISTS audit_events (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  status TEXT NOT NULL,
  details TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_events_user_created ON audit_events (user_id, created_at DESC);

-- -------------------------------- budgets ---------------------------------
CREATE TABLE IF NOT EXISTS budgets (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  currency TEXT NOT NULL,
  monthly_limit_minor BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, category, currency)
);

-- --------------------------- scheduled_payments ---------------------------
CREATE TABLE IF NOT EXISTS scheduled_payments (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  merchant_name TEXT NOT NULL,
  service_ref TEXT NOT NULL,
  category TEXT NOT NULL,
  currency TEXT NOT NULL,
  amount_minor BIGINT NOT NULL,
  frequency TEXT NOT NULL DEFAULT 'monthly',
  next_run_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------ kyc_profiles ------------------------------
CREATE TABLE IF NOT EXISTS kyc_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  onboarding_stage TEXT NOT NULL DEFAULT 'account_created',
  kyc_status TEXT NOT NULL DEFAULT 'not_started',
  legal_full_name TEXT,
  date_of_birth TEXT,
  residence_country TEXT,
  nationality TEXT,
  address_line1 TEXT,
  address_line2 TEXT,
  postal_code TEXT,
  city TEXT,
  address_country TEXT,
  selected_document_type TEXT,
  requires_selfie BOOLEAN NOT NULL DEFAULT FALSE,
  requires_proof_of_address BOOLEAN NOT NULL DEFAULT FALSE,
  selfie_captured_at TIMESTAMPTZ,
  provider_name TEXT,
  provider_case_id TEXT,
  correction_reason TEXT,
  correction_fields_json TEXT,
  submitted_at TIMESTAMPTZ,
  reviewed_at TIMESTAMPTZ,
  retention_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- --------------------------- idempotency_keys -----------------------------
CREATE TABLE IF NOT EXISTS idempotency_keys (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scope TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  status_code INTEGER NOT NULL,
  response_json TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, scope, idempotency_key)
);

-- ----------------------------- exchange_rates -----------------------------
CREATE TABLE IF NOT EXISTS exchange_rates (
  base_currency TEXT NOT NULL,
  quote_currency TEXT NOT NULL,
  market_rate_scaled BIGINT NOT NULL,
  walk_spread_bps INTEGER NOT NULL,
  fee_bps INTEGER NOT NULL,
  min_fee_minor BIGINT NOT NULL,
  provider_name TEXT NOT NULL,
  is_synthetic BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (base_currency, quote_currency)
);

CREATE TABLE IF NOT EXISTS exchange_quotes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  from_currency TEXT NOT NULL,
  to_currency TEXT NOT NULL,
  source_amount_minor BIGINT NOT NULL,
  market_rate_scaled BIGINT NOT NULL,
  offered_rate_scaled BIGINT NOT NULL,
  fee_minor BIGINT NOT NULL,
  net_source_amount_minor BIGINT NOT NULL,
  estimated_receive_minor BIGINT NOT NULL,
  provider_name TEXT NOT NULL,
  is_synthetic BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_quotes_user ON exchange_quotes (user_id);

-- The marker is written by scripts/run-postgres-migrations.mjs inside the
-- same transaction, so this file must not insert it as well.
