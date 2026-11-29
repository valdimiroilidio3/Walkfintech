-- ============================================================================
-- WALK Fintech — Production PostgreSQL / Supabase Reference Schema with RLS
-- ============================================================================
-- Note: Local sandbox/demo execution uses SQLite (node:sqlite) with identical
-- accounting invariants. Deploy this migration when connecting PostgreSQL or
-- Supabase in staging/production environments.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Profiles linked 1:1 to auth.users (Supabase Auth) or application users
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  avatar_url TEXT,
  phone TEXT,
  country TEXT NOT NULL DEFAULT 'Portugal',
  preferred_language TEXT NOT NULL DEFAULT 'pt-PT' CHECK (preferred_language IN ('pt-PT', 'pt-MZ', 'en-GB', 'en-US')),
  timezone TEXT NOT NULL DEFAULT 'Europe/Lisbon',
  display_currency TEXT NOT NULL DEFAULT 'EUR' CHECK (display_currency IN ('EUR', 'USD', 'GBP', 'MZN')),
  hide_balances_default BOOLEAN NOT NULL DEFAULT FALSE,
  notify_transactions BOOLEAN NOT NULL DEFAULT TRUE,
  notify_security BOOLEAN NOT NULL DEFAULT TRUE,
  notify_fx_alerts BOOLEAN NOT NULL DEFAULT FALSE,
  compact_mode BOOLEAN NOT NULL DEFAULT FALSE,
  onboarding_step SMALLINT NOT NULL DEFAULT 1 CHECK (onboarding_step BETWEEN 1 AND 6),
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('unverified', 'pending', 'verified', 'demo_only')),
  daily_transfer_limit_minor BIGINT NOT NULL DEFAULT 500000 CHECK (daily_transfer_limit_minor > 0),
  closed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  currency TEXT NOT NULL CHECK (currency IN ('EUR', 'USD', 'GBP', 'MZN')),
  account_number TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'frozen', 'closed')),
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, currency)
);

CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference TEXT NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE RESTRICT,
  currency TEXT NOT NULL CHECK (currency IN ('EUR', 'USD', 'GBP', 'MZN')),
  direction TEXT NOT NULL CHECK (direction IN ('credit', 'debit')),
  type TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('completed', 'pending', 'failed', 'reversed', 'cancelled')),
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  fee_minor BIGINT NOT NULL DEFAULT 0 CHECK (fee_minor >= 0),
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  counterparty_name TEXT NOT NULL,
  description TEXT,
  is_simulated BOOLEAN NOT NULL DEFAULT FALSE,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Double-entry accounting ledger: balances are ALWAYS derived from SUM(amount_minor)
CREATE TABLE IF NOT EXISTS public.ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID NOT NULL REFERENCES public.transactions(id) ON DELETE RESTRICT,
  account_id UUID REFERENCES public.accounts(id) ON DELETE RESTRICT,
  system_account_code TEXT,
  currency TEXT NOT NULL CHECK (currency IN ('EUR', 'USD', 'GBP', 'MZN')),
  amount_minor BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (
    (account_id IS NOT NULL AND system_account_code IS NULL) OR
    (account_id IS NULL AND system_account_code IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS public.beneficiaries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  bank_name TEXT NOT NULL,
  account_identifier TEXT NOT NULL,
  currency TEXT NOT NULL CHECK (currency IN ('EUR', 'USD', 'GBP', 'MZN')),
  country TEXT NOT NULL,
  email TEXT,
  is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE RESTRICT,
  label TEXT NOT NULL,
  holder_name TEXT NOT NULL,
  tier TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('virtual', 'physical')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'frozen', 'cancelled')),
  last4 TEXT NOT NULL CHECK (char_length(last4) = 4),
  expiry_display TEXT NOT NULL,
  material TEXT NOT NULL,
  accent TEXT NOT NULL,
  monthly_limit_minor BIGINT NOT NULL CHECK (monthly_limit_minor > 0),
  daily_limit_minor BIGINT NOT NULL CHECK (daily_limit_minor > 0),
  online_payments_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  international_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  contactless_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  atm_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.idempotency_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  scope TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  status_code INT NOT NULL,
  response_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, scope, idempotency_key)
);

CREATE TABLE IF NOT EXISTS public.audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  status TEXT NOT NULL,
  details TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- Row Level Security (RLS) — Mandatory User Isolation at Database Level
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.beneficiaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.idempotency_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;

-- Users can only read/update their own profile (critical ledger mutations go via service role RPC)
CREATE POLICY "profiles_own_select" ON public.profiles
  FOR SELECT USING (auth.uid() = id);
CREATE POLICY "profiles_own_update" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "accounts_own_select" ON public.accounts
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "transactions_own_select" ON public.transactions
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "ledger_own_select" ON public.ledger_entries
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.accounts a
      WHERE a.id = ledger_entries.account_id AND a.user_id = auth.uid()
    )
  );

CREATE POLICY "beneficiaries_own_all" ON public.beneficiaries
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "cards_own_select" ON public.cards
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "audit_own_select" ON public.audit_events
  FOR SELECT USING (auth.uid() = user_id);
