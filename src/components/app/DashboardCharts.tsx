"use client";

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
import { BarChart3, PieChart as PieIcon } from "lucide-react";
import { Card, EmptyState } from "@/components/ui/primitives";
import { formatMinorMoney } from "@/lib/money";
import type { CurrencyCode, DashboardAnalytics } from "@/lib/types";

const DONUT_COLORS = [
  "#003328",
  "#008542",
  "#2CA366",
  "#6CC295",
  "#A7DCC0",
  "#CBD5E1",
];

export function BalanceEvolutionChart({
  data,
  currency,
  hideBalances,
}: {
  data: DashboardAnalytics["balanceSeries"];
  currency: CurrencyCode;
  hideBalances: boolean;
}) {
  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-4">
        <h3 className="text-base font-bold text-walk-ink">Evolução do saldo</h3>
        <p className="text-xs text-walk-ink-muted">
          Reconstrução cronológica baseada nos lançamentos concluídos ({currency})
        </p>
      </div>

      {data.length === 0 ? (
        <EmptyState
          icon={<BarChart3 className="h-5 w-5" />}
          title="Sem histórico suficiente"
          description="Assim que existirem movimentos concluídos, a evolução real do saldo surgirá aqui."
        />
      ) : (
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="walkBalanceGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#008542" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#008542" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E5" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: "#707C76" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#707C76" }}
                axisLine={false}
                tickLine={false}
                width={64}
                tickFormatter={(val: number) =>
                  hideBalances
                    ? "•••"
                    : `${Math.round(val / 100).toLocaleString("pt-PT")}`
                }
              />
              <Tooltip
                formatter={(val: number) => [
                  formatMinorMoney(Math.round(val), currency, {
                    masked: hideBalances,
                  }),
                  "Saldo agregado",
                ]}
                contentStyle={{
                  borderRadius: "12px",
                  border: "1px solid #E2E8E5",
                  fontSize: "12px",
                }}
              />
              <Area
                type="monotone"
                dataKey="balanceMinor"
                stroke="#008542"
                strokeWidth={2.5}
                fill="url(#walkBalanceGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

export function ExpensesDonutChart({
  data,
  currency,
  hideBalances,
}: {
  data: DashboardAnalytics["expensesByCategory"];
  currency: CurrencyCode;
  hideBalances: boolean;
}) {
  const totalMinor = data.reduce((sum, item) => sum + item.amountMinor, 0);

  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-4">
        <h3 className="text-base font-bold text-walk-ink">Despesas por categoria</h3>
        <p className="text-xs text-walk-ink-muted">
          Total no período:{" "}
          <span className="font-mono font-semibold text-walk-ink tabular-nums">
            {formatMinorMoney(totalMinor, currency, { masked: hideBalances })}
          </span>
        </p>
      </div>

      {data.length === 0 ? (
        <EmptyState
          icon={<PieIcon className="h-5 w-5" />}
          title="Sem despesas no período"
          description="Nenhuma saída categorizada foi registada neste intervalo."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
          <div className="sm:col-span-5 h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="amountMinor"
                  nameKey="category"
                  innerRadius={48}
                  outerRadius={74}
                  paddingAngle={2}
                >
                  {data.map((entry, idx) => (
                    <Cell
                      key={entry.category}
                      fill={DONUT_COLORS[idx % DONUT_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val: number) =>
                    formatMinorMoney(Math.round(val), currency, {
                      masked: hideBalances,
                    })
                  }
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #E2E8E5",
                    fontSize: "12px",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <ul className="sm:col-span-7 space-y-2.5 text-xs">
            {data.slice(0, 6).map((item, idx) => (
              <li
                key={item.category}
                className="flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{
                      backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length],
                    }}
                  />
                  <span className="truncate font-medium text-walk-ink">
                    {item.category}
                  </span>
                  <span className="text-walk-ink-muted tabular-nums">
                    {item.percentage}%
                  </span>
                </span>
                <span className="font-mono font-semibold tabular-nums text-walk-ink">
                  {formatMinorMoney(item.amountMinor, currency, {
                    masked: hideBalances,
                  })}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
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
  const hasAny = data.some((d) => d.inflowsMinor > 0 || d.outflowsMinor > 0);

  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-walk-ink">
            Receitas vs Despesas
          </h3>
          <p className="text-xs text-walk-ink-muted">
            Últimos 3 meses (exclui transferências internas e FX)
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-medium">
          <span className="flex items-center gap-1.5 text-walk-ink-secondary">
            <span className="h-2.5 w-2.5 rounded-sm bg-walk-green" /> Entradas
          </span>
          <span className="flex items-center gap-1.5 text-walk-ink-secondary">
            <span className="h-2.5 w-2.5 rounded-sm bg-walk-forest" /> Saídas
          </span>
        </div>
      </div>

      {!hasAny ? (
        <EmptyState
          icon={<BarChart3 className="h-5 w-5" />}
          title="Sem fluxo mensal registado"
          description="Efetua movimentos ou carrega fundos sintéticos para visualizar receitas e despesas."
        />
      ) : (
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E5" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: "#707C76" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#707C76" }}
                axisLine={false}
                tickLine={false}
                width={60}
                tickFormatter={(val: number) =>
                  hideBalances
                    ? "•••"
                    : `${Math.round(val / 100).toLocaleString("pt-PT")}`
                }
              />
              <Tooltip
                formatter={(val: number, name: string) => [
                  formatMinorMoney(Math.round(val), currency, {
                    masked: hideBalances,
                  }),
                  name === "inflowsMinor" ? "Entradas" : "Saídas",
                ]}
                contentStyle={{
                  borderRadius: "12px",
                  border: "1px solid #E2E8E5",
                  fontSize: "12px",
                }}
              />
              <Bar dataKey="inflowsMinor" fill="#008542" radius={[6, 6, 0, 0]} />
              <Bar dataKey="outflowsMinor" fill="#003328" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
