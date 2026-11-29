import { getDb } from "../db";
import { convertForValuation } from "../fx-engine";
import { computeDeltaPercent } from "../money";
import { generateId } from "../security/crypto";
import { getUserProfileById } from "./auth.service";
import { listExchangeRates } from "./fx.service";
import { getUserAccounts, listUserTransactions } from "./ledger.service";
import type {
  BudgetRecord,
  CurrencyCode,
  DashboardAnalytics,
  TransactionCategory,
} from "../types";

/**
 * Computes complete dashboard & financial analytics strictly derived from
 * real ledger entries and completed transactions. Never invents returns or trends.
 */
export function getDashboardAnalytics(
  userId: string,
  overrideDisplayCurrency?: CurrencyCode,
  rangeDays = 30
): DashboardAnalytics {
  const user = getUserProfileById(userId);
  if (!user) throw new Error("Utilizador não encontrado.");

  const displayCurrency = overrideDisplayCurrency ?? user.displayCurrency;
  const accounts = getUserAccounts(userId);
  const rates = listExchangeRates();

  const accountsWithEquiv = accounts.map((acc) => ({
    ...acc,
    equivalentDisplayMinor: convertForValuation(
      acc.balanceMinor,
      acc.currency,
      displayCurrency,
      rates
    ),
  }));

  const totalBalanceDisplayMinor = accountsWithEquiv.reduce(
    (sum, a) => sum + a.equivalentDisplayMinor,
    0
  );

  const db = getDb();
  const now = new Date();
  const periodStart = new Date(now.getTime() - rangeDays * 86400 * 1000);
  const periodStartIso = periodStart.toISOString();

  // Pull all completed transactions for accurate historical reconstruction
  const allCompleted = db
    .prepare(`
      SELECT currency, direction, type, amount_minor, fee_minor, category, created_at
      FROM transactions
      WHERE user_id = ? AND status = 'completed'
      ORDER BY created_at ASC
    `)
    .all(userId);

  // Compute net cashflow within period to reconstruct exact balance at start of period
  let inflowsThisPeriodDisplay = 0;
  let outflowsThisPeriodDisplay = 0;
  let netDeltaDuringPeriodDisplay = 0;

  const categoryTotals = new Map<TransactionCategory, { amount: number; count: number }>();

  for (const row of allCompleted) {
    const createdAt = String(row.created_at);
    const currency = String(row.currency) as CurrencyCode;
    const direction = String(row.direction) as "credit" | "debit";
    const type = String(row.type);
    const amountMinor = Number(row.amount_minor);
    const feeMinor = Number(row.fee_minor);
    const category = String(row.category) as TransactionCategory;

    const eqAmount = convertForValuation(amountMinor, currency, displayCurrency, rates);
    const eqFee = convertForValuation(feeMinor, currency, displayCurrency, rates);

    if (createdAt >= periodStartIso) {
      if (direction === "credit") {
        netDeltaDuringPeriodDisplay += eqAmount;
        if (type !== "fx_conversion" && type !== "internal_transfer") {
          inflowsThisPeriodDisplay += eqAmount;
        }
      } else {
        netDeltaDuringPeriodDisplay -= eqAmount + (type === "fx_conversion" ? 0 : eqFee);
        if (type !== "fx_conversion" && type !== "internal_transfer") {
          outflowsThisPeriodDisplay += eqAmount;
          const prev = categoryTotals.get(category) ?? { amount: 0, count: 0 };
          categoryTotals.set(category, {
            amount: prev.amount + eqAmount,
            count: prev.count + 1,
          });
        }
      }
    }
  }

  const previousPeriodBalanceDisplayMinor =
    allCompleted.length > 0
      ? totalBalanceDisplayMinor - netDeltaDuringPeriodDisplay
      : null;

  const periodDeltaPercent =
    previousPeriodBalanceDisplayMinor !== null && previousPeriodBalanceDisplayMinor > 0
      ? computeDeltaPercent(totalBalanceDisplayMinor, previousPeriodBalanceDisplayMinor)
      : null;

  // Build balance evolution series (step-by-step exact cumulative balance from ledger entries)
  const balanceSeries: DashboardAnalytics["balanceSeries"] = [];
  if (allCompleted.length > 0) {
    const bucketCount = Math.min(10, Math.max(6, Math.round(rangeDays / 5)));
    const stepMs = (rangeDays * 86400 * 1000) / bucketCount;

    for (let i = 0; i <= bucketCount; i++) {
      const pointDate = new Date(periodStart.getTime() + i * stepMs);
      const pointIso = pointDate.toISOString();

      // Sum all completed ledger movements up to pointIso
      let runningDisplay = 0;
      for (const row of allCompleted) {
        if (String(row.created_at) <= pointIso) {
          const cur = String(row.currency) as CurrencyCode;
          const amt = Number(row.amount_minor);
          const fee = Number(row.fee_minor);
          const dir = String(row.direction);
          const typ = String(row.type);
          const eqAmt = convertForValuation(amt, cur, displayCurrency, rates);
          const eqFee = convertForValuation(fee, cur, displayCurrency, rates);
          if (dir === "credit") {
            runningDisplay += eqAmt;
          } else {
            runningDisplay -= eqAmt + (typ === "fx_conversion" ? 0 : eqFee);
          }
        }
      }

      balanceSeries.push({
        date: pointIso.slice(0, 10),
        label: new Intl.DateTimeFormat("pt-PT", {
          day: "2-digit",
          month: "short",
        }).format(pointDate),
        balanceMinor: Math.max(0, runningDisplay),
      });
    }
  }

  // Monthly cashflow comparison (last 6 months from real completed ledger rows)
  const cashflowSeries: DashboardAnalytics["cashflowSeries"] = [];
  for (let mOffset = 5; mOffset >= 0; mOffset--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - mOffset, 1));
    const yearMonth = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    let inflows = 0;
    let outflows = 0;

    for (const row of allCompleted) {
      if (String(row.created_at).startsWith(yearMonth)) {
        const typ = String(row.type);
        if (typ === "fx_conversion" || typ === "internal_transfer") continue;
        const eqAmt = convertForValuation(
          Number(row.amount_minor),
          String(row.currency) as CurrencyCode,
          displayCurrency,
          rates
        );
        if (String(row.direction) === "credit") inflows += eqAmt;
        else outflows += eqAmt;
      }
    }

    cashflowSeries.push({
      month: yearMonth,
      label: new Intl.DateTimeFormat("pt-PT", { month: "short" }).format(d),
      inflowsMinor: inflows,
      outflowsMinor: outflows,
    });
  }

  const totalCategoryExpenses = Array.from(categoryTotals.values()).reduce(
    (s, v) => s + v.amount,
    0
  );

  const expensesByCategory = Array.from(categoryTotals.entries())
    .map(([category, { amount, count }]) => ({
      category,
      amountMinor: amount,
      percentage:
        totalCategoryExpenses > 0
          ? Math.round((amount / totalCategoryExpenses) * 1000) / 10
          : 0,
      count,
    }))
    .sort((a, b) => b.amountMinor - a.amountMinor);

  const positiveTotal = accountsWithEquiv.reduce(
    (s, a) => s + Math.max(0, a.equivalentDisplayMinor),
    0
  );

  const currencyDistribution = accountsWithEquiv
    .filter((a) => a.balanceMinor > 0)
    .map((a) => ({
      currency: a.currency,
      balanceMinor: a.balanceMinor,
      displayMinor: a.equivalentDisplayMinor,
      percentage:
        positiveTotal > 0
          ? Math.round((a.equivalentDisplayMinor / positiveTotal) * 1000) / 10
          : 0,
    }))
    .sort((a, b) => b.displayMinor - a.displayMinor);

  const recent = listUserTransactions(userId, { page: 1, pageSize: 6 }).items;
  const sampleRate = rates[0];

  return {
    displayCurrency,
    totalBalanceDisplayMinor,
    previousPeriodBalanceDisplayMinor,
    periodDeltaPercent,
    inflowsThisMonthDisplayMinor: inflowsThisPeriodDisplay,
    outflowsThisMonthDisplayMinor: outflowsThisPeriodDisplay,
    netCashflowDisplayMinor: inflowsThisPeriodDisplay - outflowsThisPeriodDisplay,
    accounts: accountsWithEquiv,
    balanceSeries,
    cashflowSeries,
    expensesByCategory,
    currencyDistribution,
    recentTransactions: recent,
    rateMetadata: {
      providerName: sampleRate?.providerName ?? "WALK Demo Reference Feed",
      isSynthetic: sampleRate?.isSynthetic ?? true,
      updatedAt: sampleRate?.updatedAt ?? now.toISOString(),
    },
    methodologyNote: `Valores agregados em ${displayCurrency} calculados diretamente a partir dos lançamentos concluídos no ledger nos últimos ${rangeDays} dias (excluindo transferências internas e conversões FX das métricas de receita/despesa para evitar dupla contagem).`,
  };
}

export function listUserBudgets(userId: string): BudgetRecord[] {
  const db = getDb();
  const startOfMonth = new Date();
  startOfMonth.setUTCDate(1);
  startOfMonth.setUTCHours(0, 0, 0, 0);

  const budgetRows = db
    .prepare("SELECT * FROM budgets WHERE user_id = ? ORDER BY category ASC")
    .all(userId);

  const rates = listExchangeRates();
  const txRows = db
    .prepare(`
      SELECT category, currency, amount_minor
      FROM transactions
      WHERE user_id = ?
        AND direction = 'debit'
        AND status = 'completed'
        AND type NOT IN ('fx_conversion', 'internal_transfer')
        AND created_at >= ?
    `)
    .all(userId, startOfMonth.toISOString());

  return budgetRows.map((b) => {
    const category = String(b.category) as TransactionCategory;
    const currency = String(b.currency) as CurrencyCode;
    let spentMinor = 0;
    let transactionCount = 0;

    for (const tx of txRows) {
      if (String(tx.category) === category) {
        spentMinor += convertForValuation(
          Number(tx.amount_minor),
          String(tx.currency) as CurrencyCode,
          currency,
          rates
        );
        transactionCount += 1;
      }
    }

    return {
      id: String(b.id),
      userId,
      category,
      currency,
      monthlyLimitMinor: Number(b.monthly_limit_minor),
      spentMinor,
      transactionCount,
    };
  });
}

export function upsertUserBudget(params: {
  userId: string;
  category: TransactionCategory;
  currency: CurrencyCode;
  monthlyLimitMinor: number;
}): BudgetRecord {
  const db = getDb();
  const now = new Date().toISOString();
  const existing = db
    .prepare(
      "SELECT id FROM budgets WHERE user_id = ? AND category = ? AND currency = ?"
    )
    .get(params.userId, params.category, params.currency);

  if (existing) {
    db.prepare(
      "UPDATE budgets SET monthly_limit_minor = ?, updated_at = ? WHERE id = ?"
    ).run(params.monthlyLimitMinor, now, String(existing.id));
  } else {
    db.prepare(`
      INSERT INTO budgets (id, user_id, category, currency, monthly_limit_minor, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      generateId("bdg"),
      params.userId,
      params.category,
      params.currency,
      params.monthlyLimitMinor,
      now,
      now
    );
  }

  return listUserBudgets(params.userId).find(
    (b) => b.category === params.category && b.currency === params.currency
  )!;
}

export function deleteUserBudget(userId: string, budgetId: string): boolean {
  const db = getDb();
  const res = db
    .prepare("DELETE FROM budgets WHERE id = ? AND user_id = ?")
    .run(budgetId, userId);
  return Number(res.changes) > 0;
}
