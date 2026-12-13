-- WALK Fintech — Migration 005: complete core demo finance persistence
-- Idempotent, additive alignment for the demo wallet flow.

CREATE TABLE IF NOT EXISTS transfers (
  id TEXT PRIMARY KEY,
  transaction_id TEXT NOT NULL UNIQUE REFERENCES transactions(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  from_account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  to_account_id TEXT REFERENCES accounts(id) ON DELETE CASCADE,
  beneficiary_id TEXT REFERENCES beneficiaries(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN ('beneficiary', 'own_account')),
  currency TEXT NOT NULL,
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  fee_minor BIGINT NOT NULL DEFAULT 0 CHECK (fee_minor >= 0),
  status TEXT NOT NULL CHECK (status IN ('pending', 'completed', 'failed', 'cancelled', 'reversed')),
  demo_scenario TEXT NOT NULL DEFAULT 'success',
  uncertain_timeout BOOLEAN NOT NULL DEFAULT FALSE,
  idempotency_key TEXT,
  metadata_json TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_transfers_user_created ON transfers(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transfers_from_account ON transfers(from_account_id, created_at DESC);
