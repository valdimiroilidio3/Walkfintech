"use client";

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useTheme } from "@/components/providers/ThemeProvider";
import { formatMinorMoney } from "@/lib/money";
import type { CurrencyCode, DashboardAnalytics } from "@/lib/types";

const DONUT_LIGHT = ["#003328", "#008542", "#2CA366", "#5DBE8A", "#93D4B1", "#C6E7D4"];
const DONUT_DARK = ["#4CE093", "#00A854", "#2CA366", "#1F7A4D", "#19583B", "#2B463B"];

function useChartPalette() {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  return {
    isDark,
    grid: isDark ? "rgba(235, 247, 241, 0.08)" : "#E3E9E6",
    axis: isDark ? "#8FA198" : "#6C7872",
    tooltipBg: isDark ? "#17221E" : "#FFFFFF",
    tooltipBorder: isDark ? "rgba(235, 247, 241, 0.16)" : "#E3E9E6",
    tooltipText: isDark ? "#F3F7F5" : "#0F0F0F",
    primary: isDark ? "#28C777" : "#008542",
    secondary: isDark ? "#A9B8B0" : "#003328",
    barMuted: isDark ? "#1E382C" : "#CBEAD8",
    barActive: isDark ? "#00A854" : "#008542",
    donut: isDark ? DONUT_DARK : DONUT_LIGHT,
  };
}

/**
 * Pill-rounded vertical bar chart inspired by modern fintech insights.
 * Driven exclusively by real completed ledger cashflowSeries data.
 */
export function MonthlyInsightsBarChart({
  data,
  currency,
  hideBalances,
  metric = "outflows",
}: {
  data: DashboardAnalytics["cashflowSeries"];
  currency: CurrencyCode;
  hideBalances: boolean;
  metric?: "outflows" | "inflows";
}) {
  const palette = useChartPalette();

  const defaultSelectedIndex = useMemo(() => {
    if (data.length === 0) return 0;
    let bestIdx = data.length - 1;
    let maxVal = -1;
    data.forEach((d, idx) => {
      const val = metric === "outflows" ? d.outflowsMinor : d.inflowsMinor;
      if (val > maxVal) {
        maxVal = val;
        bestIdx = idx;
      }
    });
    return bestIdx;
  }, [data, metric]);

  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const activeIndex =
    selectedIndex !== null && selectedIndex < data.length
      ? selectedIndex
      : defaultSelectedIndex;

  const hasAnyValue = data.some(
    (d) => (metric === "outflows" ? d.outflowsMinor : d.inflowsMinor) > 0
  );

  if (!data.length || !hasAnyValue) {
    return (
      <div className="flex h-60 flex-col items-center justify-center rounded-xl border border-dashed border-walk-border bg-walk-surface-alt/50 px-6 text-center">
        <p className="text-sm font-semibold text-walk-ink">
          Sem {metric === "outflows" ? "despesas" : "receitas"} registadas neste período
        </p>
        <p className="mt-1 max-w-xs text-xs text-walk-ink-muted">
          Assim que realizares movimentos concluídos no ledger, a evolução mensal
          será calculada automaticamente aqui.
        </p>
      </div>
    );
  }

  const chartData = data.map((item, idx) => ({
    month: item.month,
    label: item.label.replace(".", ""),
    value: (metric === "outflows" ? item.outflowsMinor : item.inflowsMinor) / 100,
    minor: metric === "outflows" ? item.outflowsMinor : item.inflowsMinor,
    idx,
  }));

  const activePoint = chartData[activeIndex] ?? chartData[chartData.length - 1];

  return (
    <div className="w-full max-w-full min-w-0 space-y-4">
      {/* Selected month readout */}
      <div className="flex flex-wrap items-baseline justify-between gap-2 min-w-0">
        <div className="min-w-0">
          <p className="text-xs font-medium text-walk-ink-muted capitalize">
            {metric === "outflows" ? "Despesas em" : "Receitas em"}{" "}
            <span className="font-semibold text-walk-ink">{activePoint.label}</span>{" "}
            <span className="text-[11px]">({activePoint.month})</span>
          </p>
          <p className="mt-0.5 font-mono text-2xl sm:text-3xl font-bold text-walk-ink tabular-nums">
            {formatMinorMoney(activePoint.minor, currency, {
              masked: hideBalances,
            })}
          </p>
        </div>

        {/* Accessible keyboard month pills */}
        <div
          className="flex flex-wrap items-center gap-1"
          role="tablist"
          aria-label="Selecionar mês no gráfico"
        >
          {chartData.map((pt) => {
            const isSelected = pt.idx === activeIndex;
            return (
              <button
                key={pt.month}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedIndex(pt.idx)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize transition-colors ${
                  isSelected
                    ? "bg-walk-green text-white shadow-walk-xs"
                    : "text-walk-ink-muted hover:bg-walk-muted hover:text-walk-ink"
                }`}
              >
                {pt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Pill-rounded Bar Chart */}
      <div className="h-56 w-full max-w-full min-w-0 overflow-hidden" aria-label="Gráfico mensal em barras">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            margin={{ top: 8, right: 6, left: -12, bottom: 2 }}
            barCategoryGap="24%"
          >
            <CartesianGrid
              strokeDasharray="3 4"
              stroke={palette.grid}
              vertical={false}
            />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: palette.axis }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: palette.axis }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) =>
                hideBalances
                  ? "••"
                  : v >= 1000
                    ? `${Math.round(v / 1000)}k`
                    : `${Math.round(v)}`
              }
            />
            <Tooltip
              cursor={{
                fill: palette.isDark
                  ? "rgba(255,255,255,0.03)"
                  : "rgba(0,51,40,0.04)",
                radius: 12,
              }}
              contentStyle={{
                borderRadius: "14px",
                border: `1px solid ${palette.tooltipBorder}`,
                backgroundColor: palette.tooltipBg,
                color: palette.tooltipText,
                fontSize: "12px",
                boxShadow: "var(--shadow-md)",
              }}
              labelStyle={{
                color: palette.tooltipText,
                fontWeight: 700,
                textTransform: "capitalize",
              }}
              formatter={(value: number) => [
                formatMinorMoney(Math.round(value * 100), currency, {
                  masked: hideBalances,
                }),
                metric === "outflows" ? "Despesas" : "Receitas",
              ]}
            />
            <Bar
              dataKey="value"
              radius={[14, 14, 14, 14]}
              maxBarSize={42}
              onClick={(_barData, index) => {
                if (typeof index === "number") setSelectedIndex(index);
              }}
              className="cursor-pointer"
            >
              {chartData.map((entry) => (
                <Cell
                  key={entry.month}
                  fill={
                    entry.idx === activeIndex
                      ? palette.barActive
                      : palette.barMuted
                  }
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function BalanceEvolutionChart({
  data,
  currency,
  hideBalances,
  days,
}: {
  data: DashboardAnalytics["balanceSeries"];
  currency: CurrencyCode;
  hideBalances: boolean;
  days?: number;
}) {
  const palette = useChartPalette();

  if (!data.length) {
    return (
      <div className="flex h-60 flex-col items-center justify-center rounded-xl border border-dashed border-walk-border bg-walk-surface-alt/50 px-5 text-center">
        <p className="text-xs font-semibold text-walk-ink">
          Sem histórico suficiente para gerar a curva de saldo
        </p>
        <p className="mt-1 text-[11px] text-walk-ink-muted max-w-xs">
          Assim que existirem lançamentos concluídos no ledger, a evolução em{" "}
          {currency} será reconstruída automaticamente.
        </p>
      </div>
    );
  }

  const chartData = data.map((p) => ({
    ...p,
    value: p.balanceMinor / 100,
  }));

  return (
    <div className="space-y-2 w-full max-w-full min-w-0">
      <div className="flex items-center justify-between gap-2 text-[11px] text-walk-ink-muted">
        <span>Unidade: {currency}</span>
        {days ? <span>Janela: últimos {days} dias</span> : null}
      </div>
      <div
        role="img"
        aria-label={`Gráfico de evolução do saldo consolidado em ${currency}${days ? ` nos últimos ${days} dias` : ""}`}
        className="h-56 w-full max-w-full min-w-0 overflow-hidden"
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={chartData}
            margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
          >
            <defs>
              <linearGradient id="walkBalanceGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={palette.primary} stopOpacity={0.28} />
                <stop offset="100%" stopColor={palette.primary} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 4"
              stroke={palette.grid}
              vertical={false}
            />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: palette.axis }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: palette.axis }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) =>
                hideBalances
                  ? "••"
                  : v >= 1000
                    ? `${Math.round(v / 1000)}k`
                    : `${Math.round(v)}`
              }
            />
            <Tooltip
              contentStyle={{
                borderRadius: "14px",
                border: `1px solid ${palette.tooltipBorder}`,
                backgroundColor: palette.tooltipBg,
                color: palette.tooltipText,
                fontSize: "12px",
                boxShadow: "var(--shadow-md)",
              }}
              labelStyle={{ color: palette.tooltipText, fontWeight: 700 }}
              formatter={(value: number) => [
                formatMinorMoney(Math.round(value * 100), currency, {
                  masked: hideBalances,
                }),
                `Saldo (${currency})`,
              ]}
            />
            <Area
              type="monotone"
              dataKey="value"
              stroke={palette.primary}
              strokeWidth={2.5}
              fill="url(#walkBalanceGrad)"
              activeDot={{ r: 5, fill: palette.primary, strokeWidth: 0 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function ExpensesDonutChart({
  data,
  currency,
  hideBalances,
  days,
}: {
  data: DashboardAnalytics["expensesByCategory"];
  currency: CurrencyCode;
  hideBalances: boolean;
  days?: number;
}) {
  const palette = useChartPalette();

  if (!data.length) {
    return (
      <div className="flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-walk-border bg-walk-surface-alt/50 px-5 text-center">
        <p className="text-xs font-semibold text-walk-ink">
          Sem despesas categorizadas{days ? ` nos últimos ${days} dias` : " neste período"}
        </p>
        <p className="mt-1 text-[11px] text-walk-ink-muted max-w-xs">
          As categorias em {currency} aparecem automaticamente após pagamentos ou compras concluídas.
        </p>
      </div>
    );
  }

  const totalMinor = data.reduce((sum, item) => sum + item.amountMinor, 0);

  return (
    <div className="space-y-3 w-full max-w-full min-w-0">
      <div className="flex items-center justify-between gap-2 text-[11px] text-walk-ink-muted">
        <span>Unidade: {currency}</span>
        <span className="font-mono font-semibold text-walk-ink tabular-nums">
          Total:{" "}
          {formatMinorMoney(totalMinor, currency, { masked: hideBalances })}
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-4 items-center w-full max-w-full min-w-0">
        <div
          role="img"
          aria-label={`Distribuição de despesas por categoria em ${currency}`}
          className="h-52 w-full max-w-full min-w-0 overflow-hidden"
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="amountMinor"
                nameKey="category"
                cx="50%"
                cy="50%"
                innerRadius={52}
                outerRadius={78}
                paddingAngle={3}
                stroke="none"
              >
                {data.map((item, idx) => (
                  <Cell
                    key={item.category}
                    fill={palette.donut[idx % palette.donut.length]}
                  />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  borderRadius: "14px",
                  border: `1px solid ${palette.tooltipBorder}`,
                  backgroundColor: palette.tooltipBg,
                  color: palette.tooltipText,
                  fontSize: "12px",
                  boxShadow: "var(--shadow-md)",
                }}
                formatter={(value: number) =>
                  formatMinorMoney(value, currency, { masked: hideBalances })
                }
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <ul className="space-y-2.5 text-xs min-w-0">
          {data.slice(0, 6).map((item, idx) => (
            <li
              key={item.category}
              className="flex items-center justify-between gap-2.5 min-w-0"
            >
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: palette.donut[idx % palette.donut.length],
                  }}
                  aria-hidden="true"
                />
                <span className="truncate font-medium text-walk-ink">
                  {item.category}
                </span>
              </span>
              <span className="font-mono font-semibold text-walk-ink-secondary tabular-nums shrink-0">
                {hideBalances
                  ? `${item.percentage}%`
                  : `${formatMinorMoney(item.amountMinor, currency)} · ${item.percentage}%`}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function CashflowBarChart({
  data,
  currency,
  hideBalances,
}: {
  data: DashboardAnalytics["cashflowSeries"];
  currency: CurrencyCode;
  hideBalances: boolean;
}) {
  const palette = useChartPalette();

  if (!data.length) {
    return (
      <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-walk-border text-xs text-walk-ink-muted">
        Sem dados de fluxo de caixa neste período.
      </div>
    );
  }

  const chartData = data.map((d) => ({
    label: d.label.replace(".", ""),
    Entradas: d.inflowsMinor / 100,
    Saídas: d.outflowsMinor / 100,
  }));

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4 text-xs text-walk-ink-secondary">
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: palette.primary }}
          />
          Entradas
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: palette.secondary }}
          />
          Saídas
        </span>
      </div>
      <div className="h-56 w-full max-w-full min-w-0 overflow-hidden">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
          >
            <CartesianGrid
              strokeDasharray="3 4"
              stroke={palette.grid}
              vertical={false}
            />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: palette.axis }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: palette.axis }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => (hideBalances ? "••" : `${Math.round(v)}`)}
            />
            <Tooltip
              contentStyle={{
                borderRadius: "14px",
                border: `1px solid ${palette.tooltipBorder}`,
                backgroundColor: palette.tooltipBg,
                color: palette.tooltipText,
                fontSize: "12px",
                boxShadow: "var(--shadow-md)",
              }}
              labelStyle={{ color: palette.tooltipText, fontWeight: 700 }}
              formatter={(value: number, name: string) => [
                formatMinorMoney(Math.round(value * 100), currency, {
                  masked: hideBalances,
                }),
                name,
              ]}
            />
            <Bar
              dataKey="Entradas"
              fill={palette.primary}
              radius={[8, 8, 8, 8]}
              maxBarSize={24}
            />
            <Bar
              dataKey="Saídas"
              fill={palette.secondary}
              radius={[8, 8, 8, 8]}
              maxBarSize={24}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
