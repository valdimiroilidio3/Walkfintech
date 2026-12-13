import { convertForValuation } from "../fx-engine";
import { buildSyntheticRateMatrix } from "../fx-engine";
import { computeDeltaPercent } from "../money";
import type {
  AccountSummary,
  CurrencyCode,
  DashboardAnalytics,
  ExchangeRateRecord,
  TransactionCategory,
  UserProfile,
} from "../types";
import { pgGetUserAccounts } from "./accounts.repository";
import { pgListUserTransactions } from "./ledger.repository";
import { queryPostgres } from "./postgres";

type Row = Record<string, unknown>;

export async function pgGetDashboardAnalytics(
  userId: string,
  displayCurrency: CurrencyCode,
  rangeDays = 30,
  accountsOverride?: AccountSummary[],
  userOverride?: UserProfile
): Promise<DashboardAnalytics> {
  const userResult = await queryPostgres<Row>(
    "SELECT * FROM users WHERE id=$1",
    [userId]
  );
  const userRow = userResult.rows[0];
  if (!userRow) throw new Error("Utilizador não encontrado.");

  const accounts = accountsOverride ?? await pgGetUserAccounts(userId);
  const rateResult = await queryPostgres<Row>(
    "SELECT * FROM exchange_rates ORDER BY base_currency, quote_currency"
  );
  let rates: ExchangeRateRecord[] = rateResult.rows.map((row) => ({
    baseCurrency: String(row.base_currency) as CurrencyCode,
    quoteCurrency: String(row.quote_currency) as CurrencyCode,
    marketRateScaled: Number(row.market_rate_scaled),
    walkSpreadBps: Number(row.walk_spread_bps),
    feeBps: Number(row.fee_bps),
    minFeeMinor: Number(row.min_fee_minor),
    providerName: String(row.provider_name),
    isSynthetic: Boolean(row.is_synthetic),
    updatedAt: String(row.updated_at),
  }));
  if (rates.length === 0) {
    rates = buildSyntheticRateMatrix(new Date().toISOString());
  }

  const now = new Date();
  const periodStart = new Date(now.getTime() - rangeDays * 86400 * 1000);
  const periodStartIso = periodStart.toISOString();
  const nowIso = now.toISOString();

  const ledger = await queryPostgres<Row>(
    `SELECT le.currency,le.entry_type,le.amount_minor,le.created_at
     FROM ledger_entries le
     JOIN accounts a ON a.id=le.account_id
     WHERE a.user_id=$1
     ORDER BY le.created_at ASC`,
    [userId]
  );
  const completed = await queryPostgres<Row>(
    `SELECT currency,direction,type,amount_minor,fee_minor,category,created_at
     FROM transactions
     WHERE user_id=$1 AND status='completed'
     ORDER BY created_at ASC`,
    [userId]
  );

  const accountsWithEquiv = accounts.map((account) => ({
    ...account,
    equivalentDisplayMinor: convertForValuation(
      account.balanceMinor,
      account.currency,
      displayCurrency,
      rates
    ),
  }));
  const totalBalanceDisplayMinor = accountsWithEquiv.reduce(
    (sum, account) => sum + account.equivalentDisplayMinor,
    0
  );
  const totalAvailableDisplayMinor = accounts.reduce(
    (sum, account) => sum + convertForValuation(
      account.availableMinor,
      account.currency,
      displayCurrency,
      rates
    ),
    0
  );
  const totalPendingDebitDisplayMinor = accounts.reduce(
    (sum, account) => sum + convertForValuation(
      account.pendingDebitMinor,
      account.currency,
      displayCurrency,
      rates
    ),
    0
  );

  let inflowsThisPeriod = 0;
  let outflowsThisPeriod = 0;
  const categoryTotals = new Map<TransactionCategory, { amount: number; count: number }>();
  for (const row of completed.rows) {
    const createdAt = String(row.created_at);
    if (createdAt < periodStartIso) continue;
    const type = String(row.type);
    if (type === "fx_conversion" || type === "internal_transfer") continue;
    const currency = String(row.currency) as CurrencyCode;
    const amount = Number(row.amount_minor);
    const fee = Number(row.fee_minor ?? 0);
    if (String(row.direction) === "credit") {
      inflowsThisPeriod += convertForValuation(amount, currency, displayCurrency, rates);
    } else {
      const total = convertForValuation(amount, currency, displayCurrency, rates)
        + convertForValuation(fee, currency, displayCurrency, rates);
      outflowsThisPeriod += total;
      const category = String(row.category ?? "Outros") as TransactionCategory;
      const prev = categoryTotals.get(category) ?? { amount: 0, count: 0 };
      categoryTotals.set(category, { amount: prev.amount + total, count: prev.count + 1 });
    }
  }

  const prePeriodByCurrency = new Map<CurrencyCode, number>();
  for (const row of ledger.rows) {
    if (String(row.created_at) < periodStartIso) {
      const currency = String(row.currency) as CurrencyCode;
      const signed = String(row.entry_type) === "credit"
        ? Number(row.amount_minor)
        : -Number(row.amount_minor);
      prePeriodByCurrency.set(currency, (prePeriodByCurrency.get(currency) ?? 0) + signed);
    }
  }
  let previousPeriodBalanceDisplayMinor: number | null = null;
  if (ledger.rows.length > 0) {
    previousPeriodBalanceDisplayMinor = 0;
    for (const [currency, minor] of prePeriodByCurrency) {
      previousPeriodBalanceDisplayMinor += convertForValuation(
        minor,
        currency,
        displayCurrency,
        rates
      );
    }
  }
  const periodDeltaPercent =
    previousPeriodBalanceDisplayMinor !== null && previousPeriodBalanceDisplayMinor > 0
      ? computeDeltaPercent(totalBalanceDisplayMinor, previousPeriodBalanceDisplayMinor)
      : null;

  const balanceSeries: DashboardAnalytics["balanceSeries"] = [];
  const bucketCount = Math.min(10, Math.max(6, Math.round(rangeDays / 5)));
  const stepMs = rangeDays * 86400 * 1000 / bucketCount;
  for (let i = 0; i <= bucketCount; i++) {
    const pointDate = i === bucketCount
      ? now
      : new Date(periodStart.getTime() + i * stepMs);
    let pointBalance = 0;
    if (i === bucketCount) {
      pointBalance = totalBalanceDisplayMinor;
    } else {
      const pointIso = pointDate.toISOString();
      const running = new Map<CurrencyCode, number>();
      for (const row of ledger.rows) {
        if (String(row.created_at) <= pointIso) {
          const currency = String(row.currency) as CurrencyCode;
          const signed = String(row.entry_type) === "credit"
            ? Number(row.amount_minor)
            : -Number(row.amount_minor);
          running.set(currency, (running.get(currency) ?? 0) + signed);
        }
      }
      for (const [currency, minor] of running) {
        pointBalance += convertForValuation(minor, currency, displayCurrency, rates);
      }
    }
    balanceSeries.push({
      date: pointDate.toISOString().slice(0, 10),
      label: new Intl.DateTimeFormat("pt-PT", { day: "2-digit", month: "short" }).format(pointDate),
      balanceMinor: Math.max(0, pointBalance),
    });
  }

  const cashflowSeries: DashboardAnalytics["cashflowSeries"] = [];
  for (let offset = 5; offset >= 0; offset--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
    const yearMonth = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    let inflows = 0;
    let outflows = 0;
    for (const row of completed.rows) {
      if (!String(row.created_at).startsWith(yearMonth)) continue;
      if (["fx_conversion", "internal_transfer"].includes(String(row.type))) continue;
      const currency = String(row.currency) as CurrencyCode;
      const amount = convertForValuation(Number(row.amount_minor), currency, displayCurrency, rates);
      if (String(row.direction) === "credit") inflows += amount;
      else outflows += amount + convertForValuation(Number(row.fee_minor ?? 0), currency, displayCurrency, rates);
    }
    cashflowSeries.push({
      month: yearMonth,
      label: new Intl.DateTimeFormat("pt-PT", { month: "short" }).format(d),
      inflowsMinor: inflows,
      outflowsMinor: outflows,
    });
  }

  const totalCategoryExpenses = Array.from(categoryTotals.values()).reduce((sum, value) => sum + value.amount, 0);
  const expensesByCategory = Array.from(categoryTotals.entries())
    .map(([category, value]) => ({
      category,
      amountMinor: value.amount,
      percentage: totalCategoryExpenses > 0
        ? Math.round(value.amount / totalCategoryExpenses * 1000) / 10
        : 0,
      count: value.count,
    }))
    .sort((a, b) => b.amountMinor - a.amountMinor);

  const positiveTotal = accountsWithEquiv.reduce(
    (sum, account) => sum + Math.max(0, account.equivalentDisplayMinor),
    0
  );
  const currencyDistribution = accountsWithEquiv
    .filter((account) => account.balanceMinor > 0)
    .map((account) => ({
      currency: account.currency,
      balanceMinor: account.balanceMinor,
      displayMinor: account.equivalentDisplayMinor,
      percentage: positiveTotal > 0
        ? Math.round(account.equivalentDisplayMinor / positiveTotal * 1000) / 10
        : 0,
    }))
    .sort((a, b) => b.displayMinor - a.displayMinor);

  const activeCurrencies = new Set(
    accounts
      .filter((account) => account.balanceMinor !== 0 || account.pendingDebitMinor > 0)
      .map((account) => account.currency)
  );
  const recent = await pgListUserTransactions(userId, { page: 1, pageSize: 6 });
  const sampleRate = rates[0];

  return {
    displayCurrency,
    totalBalanceDisplayMinor,
    totalAvailableDisplayMinor,
    totalPendingDebitDisplayMinor,
    previousPeriodBalanceDisplayMinor,
    periodDeltaPercent,
    inflowsThisMonthDisplayMinor: inflowsThisPeriod,
    outflowsThisMonthDisplayMinor: outflowsThisPeriod,
    netCashflowDisplayMinor: inflowsThisPeriod - outflowsThisPeriod,
    rangeDays,
    periodStartDate: periodStartIso.slice(0, 10),
    periodEndDate: nowIso.slice(0, 10),
    hasMultiCurrencyAccounts:
      activeCurrencies.size > 1 ||
      (activeCurrencies.size === 1 && !activeCurrencies.has(displayCurrency)),
    accounts: accountsWithEquiv,
    balanceSeries,
    cashflowSeries,
    expensesByCategory,
    currencyDistribution,
    recentTransactions: recent.items,
    rateMetadata: {
      providerName: sampleRate?.providerName ?? "WALK Demo Reference Feed",
      isSynthetic: sampleRate?.isSynthetic ?? true,
      updatedAt: sampleRate?.updatedAt ?? nowIso,
    },
    methodologyNote: `Valores consolidados em ${displayCurrency} a partir dos lançamentos reais do ledger PostgreSQL nos últimos ${rangeDays} dias.`,
  };
}
