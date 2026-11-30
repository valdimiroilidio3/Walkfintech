export const WALK_LANDING_COLORS = {
  bgPrimary: "#020806",
  bgSecondary: "#06130F",
  surfaceElevated: "#0B1A15",
  greenPrimary: "#00F58A",
  greenSecondary: "#00C978",
  greenSoft: "#A2FFC9",
  textPrimary: "#F5F8F6",
  textSecondary: "#A1ADA7",
  borderSubtle: "rgba(160, 255, 205, 0.14)",
  borderHover: "rgba(160, 255, 205, 0.30)",
} as const;

export const WALK_LANDING_RADII = {
  pill: "9999px",
  card: "20px",
  panel: "24px",
  phoneOuter: "38px",
  phoneInner: "31px",
} as const;

export const WALK_LANDING_SHADOWS = {
  primaryCta: "0 14px 36px rgba(0, 245, 138, 0.24)",
  elevatedPanel: "0 24px 60px rgba(0, 0, 0, 0.56)",
  phoneFront:
    "0 34px 80px rgba(0, 0, 0, 0.78), 0 0 0 1px rgba(160, 255, 205, 0.20)",
  phoneRear:
    "0 26px 64px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(160, 255, 205, 0.14)",
} as const;

export const WALK_LANDING_TRANSITIONS = {
  cinematicEase: [0.22, 1, 0.36, 1] as const,
  fastMs: 180,
  normalMs: 320,
  entranceSec: 0.6,
} as const;

export const WALK_LANDING_BREAKPOINTS = {
  xs: 320,
  sm: 375,
  mobileMax: 430,
  tablet: 768,
  desktop: 1024,
  wide: 1440,
} as const;

export type DemoCurrencyCode = "EUR" | "USD" | "GBP" | "MZN";

export interface DemoWalletCurrency {
  readonly code: DemoCurrencyCode;
  readonly label: string;
  readonly formattedBalance: string;
  readonly monthlyDelta: string;
  readonly cardLast4: string;
  readonly cardTier: string;
}

/**
 * Strictly synthetic demonstration values displayed inside the hero phone mockups.
 * Clearly labeled as "Demonstração" in the UI — never presented as real account balances.
 */
export const DEMO_WALLET_CURRENCIES: readonly DemoWalletCurrency[] = [
  {
    code: "EUR",
    label: "Euro",
    formattedBalance: "12 480,50 €",
    monthlyDelta: "+6,4% mês (demo)",
    cardLast4: "4821",
    cardTier: "WALK PREMIUM",
  },
  {
    code: "USD",
    label: "Dólar EUA",
    formattedBalance: "$ 13,540.20",
    monthlyDelta: "+4,1% mês (demo)",
    cardLast4: "9042",
    cardTier: "WALK VIRTUAL",
  },
  {
    code: "GBP",
    label: "Libra",
    formattedBalance: "£ 10,615.80",
    monthlyDelta: "+2,8% mês (demo)",
    cardLast4: "3176",
    cardTier: "WALK DARK",
  },
  {
    code: "MZN",
    label: "Metical",
    formattedBalance: "862 400,00 MT",
    monthlyDelta: "+5,2% mês (demo)",
    cardLast4: "7714",
    cardTier: "WALK PLUS",
  },
] as const;

export interface DemoExpensePoint {
  readonly day: string;
  readonly value: number;
}

export const DEMO_EXPENSE_SERIES: readonly DemoExpensePoint[] = [
  { day: "Seg", value: 26 },
  { day: "Ter", value: 44 },
  { day: "Qua", value: 38 },
  { day: "Qui", value: 68 },
  { day: "Sex", value: 54 },
  { day: "Sáb", value: 78 },
  { day: "Dom", value: 62 },
] as const;

export interface DemoTransactionPreview {
  readonly id: string;
  readonly merchant: string;
  readonly category: string;
  readonly amount: string;
  readonly positive: boolean;
}

export const DEMO_TRANSACTIONS_PREVIEW: readonly DemoTransactionPreview[] = [
  {
    id: "tx-demo-1",
    merchant: "Câmbio EUR → USD",
    category: "Conversão · Demo",
    amount: "+250,00 $",
    positive: true,
  },
  {
    id: "tx-demo-2",
    merchant: "Mercado Central",
    category: "Cartão · Demo",
    amount: "-42,80 €",
    positive: false,
  },
  {
    id: "tx-demo-3",
    merchant: "Transferência Sofia",
    category: "Envio · Demo",
    amount: "-120,00 €",
    positive: false,
  },
] as const;

export type HeroBenefitIconKey = "zap" | "shield" | "globe" | "sparkles";

export interface HeroBenefitItem {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly icon: HeroBenefitIconKey;
}

export const HERO_BENEFITS: readonly HeroBenefitItem[] = [
  {
    id: "rapido",
    title: "Rápido",
    description: "Transferências e câmbio com cotações de 60s.",
    icon: "zap",
  },
  {
    id: "seguro",
    title: "Seguro",
    description: "Sessões HttpOnly, PIN de 4 dígitos e WebAuthn.",
    icon: "shield",
  },
  {
    id: "multimoeda",
    title: "Multimoeda",
    description: "Contas integradas em EUR, USD, GBP e MZN.",
    icon: "globe",
  },
  {
    id: "inteligente",
    title: "Inteligente",
    description: "Análise de despesas, limites e cartões em tempo real.",
    icon: "sparkles",
  },
] as const;
