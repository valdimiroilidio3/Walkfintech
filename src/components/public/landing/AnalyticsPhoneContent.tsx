"use client";

import { motion, useReducedMotion } from "framer-motion";
import { TrendingDown } from "lucide-react";
import {
  DEMO_EXPENSE_SERIES,
  DEMO_TRANSACTIONS_PREVIEW,
  WALK_LANDING_TRANSITIONS,
} from "./landing-tokens";

/**
 * Animated SVG financial expense curve with one-shot initial draw animation
 * (respects prefers-reduced-motion; zero continuous loops).
 */
export function FinancialChart() {
  const prefersReducedMotion = useReducedMotion();

  // Map 7 demo points onto a clean 220x84 SVG chart
  const width = 220;
  const height = 84;
  const padX = 8;
  const padTop = 10;
  const padBottom = 10;
  const stepX = (width - padX * 2) / (DEMO_EXPENSE_SERIES.length - 1);

  const coords = DEMO_EXPENSE_SERIES.map((pt, i) => ({
    x: padX + i * stepX,
    y:
      height -
      padBottom -
      ((pt.value - 15) / 70) * (height - padTop - padBottom),
    day: pt.day,
  }));

  const linePath = coords
    .map((pt, idx) => `${idx === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(" ");

  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${height} L ${coords[0].x.toFixed(1)} ${height} Z`;

  return (
    <div className="rounded-2xl border border-[rgba(160,255,205,0.12)] bg-[#0B1A15]/90 p-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-medium text-[#A1ADA7]">
            Despesas da semana · Demo
          </p>
          <p className="mt-0.5 font-mono text-sm font-bold text-[#F5F8F6] tabular-nums">
            618,40 €
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-[#00F58A]/30 bg-[#00F58A]/12 px-2 py-0.5 font-mono text-[9px] font-semibold text-[#00F58A] tabular-nums">
          <TrendingDown className="h-3 w-3" aria-hidden="true" />
          -14,2%
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Gráfico demonstrativo de evolução de despesas semanais"
        className="mt-2 h-[74px] w-full overflow-visible"
      >
        <defs>
          <linearGradient id="walk-chart-area" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#00F58A" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#00F58A" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Subtle reference lines */}
        <line
          x1={padX}
          y1={height * 0.35}
          x2={width - padX}
          y2={height * 0.35}
          stroke="rgba(160,255,205,0.08)"
          strokeDasharray="3 3"
        />
        <line
          x1={padX}
          y1={height * 0.7}
          x2={width - padX}
          y2={height * 0.7}
          stroke="rgba(160,255,205,0.08)"
          strokeDasharray="3 3"
        />

        {/* Area fill */}
        <motion.path
          d={areaPath}
          fill="url(#walk-chart-area)"
          initial={prefersReducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.65, delay: 0.25 }}
        />

        {/* Animated stroke curve */}
        <motion.path
          d={linePath}
          fill="none"
          stroke="#00F58A"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={prefersReducedMotion ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{
            duration: 0.9,
            delay: 0.2,
            ease: WALK_LANDING_TRANSITIONS.cinematicEase,
          }}
        />

        {/* Highlight endpoint dot */}
        <circle
          cx={coords[coords.length - 1].x}
          cy={coords[coords.length - 1].y}
          r="3.5"
          fill="#020806"
          stroke="#00F58A"
          strokeWidth="2"
        />
      </svg>

      <div
        aria-hidden="true"
        className="mt-1 flex items-center justify-between px-1 font-mono text-[8px] text-[#A1ADA7]/75"
      >
        {DEMO_EXPENSE_SERIES.map((pt) => (
          <span key={pt.day}>{pt.day}</span>
        ))}
      </div>
    </div>
  );
}

/**
 * Rear overlapping smartphone — financial analysis, expense chart,
 * demonstrative KPI cards, and fictional transaction preview.
 */
export function AnalyticsPhoneContent() {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[11px] font-semibold text-[#F5F8F6]">
            Análise financeira
          </p>
          <p className="text-[9px] text-[#A1ADA7]">
            Resumo demonstrativo
          </p>
        </div>
        <span className="rounded-full border border-[rgba(160,255,205,0.18)] bg-[#06130F] px-2 py-0.5 text-[8px] font-semibold uppercase tracking-wider text-[#A2FFC9]">
          Demo
        </span>
      </div>

      {/* Expense line/area chart */}
      <FinancialChart />

      {/* Mini financial insight cards */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-[rgba(160,255,205,0.12)] bg-[#0B1A15]/85 p-2.5">
          <p className="text-[9px] text-[#A1ADA7]">Orçamento mensal</p>
          <p className="mt-0.5 font-mono text-xs font-bold text-[#00F58A] tabular-nums">
            68%
          </p>
          <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/10">
            <div className="h-full w-[68%] rounded-full bg-[#00F58A]" />
          </div>
        </div>
        <div className="rounded-xl border border-[rgba(160,255,205,0.12)] bg-[#0B1A15]/85 p-2.5">
          <p className="text-[9px] text-[#A1ADA7]">Cotação câmbio</p>
          <p className="mt-0.5 font-mono text-xs font-bold text-[#F5F8F6] tabular-nums">
            60s
          </p>
          <p className="mt-1 text-[8px] text-[#A2FFC9]">Taxa transparente</p>
        </div>
      </div>

      {/* Fictional demo transactions list */}
      <div className="space-y-1.5">
        <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[#A1ADA7]">
          Movimentos recentes (demo)
        </p>
        <ul className="space-y-1.5">
          {DEMO_TRANSACTIONS_PREVIEW.map((tx) => (
            <li
              key={tx.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-[rgba(160,255,205,0.10)] bg-[#06130F]/90 px-2.5 py-2"
            >
              <div className="min-w-0">
                <p className="truncate text-[10px] font-semibold text-[#F5F8F6]">
                  {tx.merchant}
                </p>
                <p className="truncate text-[8.5px] text-[#A1ADA7]">
                  {tx.category}
                </p>
              </div>
              <span
                className={`shrink-0 font-mono text-[10px] font-semibold tabular-nums ${
                  tx.positive ? "text-[#00F58A]" : "text-[#F5F8F6]"
                }`}
              >
                {tx.amount}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
