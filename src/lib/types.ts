export const SUPPORTED_CURRENCIES = ["EUR", "USD", "GBP", "MZN"] as const;
export type CurrencyCode = (typeof SUPPORTED_CURRENCIES)[number];

export interface CurrencyMeta {
  code: CurrencyCode;
  name: string;
  symbol: string;
  minorUnits: number; // 2 decimals => factor 100
  locale: string;
  regionLabel: string;
  flagCode: "EU" | "US" | "GB" | "MZ";
}

export const CURRENCY_META: Record<CurrencyCode, CurrencyMeta> = {
  EUR: {
    code: "EUR",
    name: "Euro",
    symbol: "€",
    minorUnits: 2,
    locale: "pt-PT",
    regionLabel: "Zona Euro",
    flagCode: "EU",
  },
  USD: {
    code: "USD",
    name: "Dólar Americano",
    symbol: "$",
    minorUnits: 2,
    locale: "pt-PT",
    regionLabel: "Estados Unidos",
    flagCode: "US",
  },
  GBP: {
    code: "GBP",
    name: "Libra Esterlina",
    symbol: "£",
    minorUnits: 2,
    locale: "pt-PT",
    regionLabel: "Reino Unido",
    flagCode: "GB",
  },
  MZN: {
    code: "MZN",
    name: "Metical Moçambicano",
    symbol: "MT",
    minorUnits: 2,
    locale: "pt-PT",
    regionLabel: "Moçambique",
    flagCode: "MZ",
  },
};

export const EXPENSE_CATEGORIES = [
  "Alimentação",
  "Habitação",
  "Transportes",
  "Compras",
  "Viagens",
  "Subscrições",
  "Saúde",
  "Transferências",
  "Câmbio",
  "Rendimentos",
  "Outros",
] as const;

export type TransactionCategory = (typeof EXPENSE_CATEGORIES)[number];

export type TransactionDirection = "credit" | "debit";

export type TransactionStatus =
  | "completed"
  | "pending"
  | "failed"
  | "reversed"
  | "cancelled";

export type TransactionType =
  | "transfer_in"
  | "transfer_out"
  | "internal_transfer"
  | "fx_conversion"
  | "card_payment"
  | "service_payment"
  | "demo_topup"
  | "refund";

export const SUPPORTED_LANGUAGES = ["pt-PT", "pt-MZ", "en-GB", "en-US"] as const;
export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number];

export const LANGUAGE_META: Record<LanguageCode, { label: string; region: string }> = {
  "pt-PT": { label: "Português (Portugal)", region: "Europa · EUR" },
  "pt-MZ": { label: "Português (Moçambique)", region: "África Austral · MZN" },
  "en-GB": { label: "English (United Kingdom)", region: "Reino Unido · GBP" },
  "en-US": { label: "English (United States)", region: "Estados Unidos · USD" },
};

export const SUPPORTED_TIMEZONES = [
  { value: "Europe/Lisbon", label: "Europe/Lisbon (WET/WEST · UTC+0/+1)" },
  { value: "Africa/Maputo", label: "Africa/Maputo (CAT · UTC+2)" },
  { value: "Europe/London", label: "Europe/London (GMT/BST · UTC+0/+1)" },
  { value: "America/New_York", label: "America/New_York (EST/EDT · UTC-5/-4)" },
  { value: "Europe/Madrid", label: "Europe/Madrid (CET/CEST · UTC+1/+2)" },
  { value: "Europe/Paris", label: "Europe/Paris (CET/CEST · UTC+1/+2)" },
  { value: "Europe/Berlin", label: "Europe/Berlin (CET/CEST · UTC+1/+2)" },
  { value: "America/Sao_Paulo", label: "America/Sao_Paulo (BRT · UTC-3)" },
  { value: "UTC", label: "UTC (Tempo Universal Coordenado)" },
] as const;

export const SUPPORTED_TIMEZONE_VALUES = SUPPORTED_TIMEZONES.map((t) => t.value);

export type VerificationStatus =
  | "unverified"
  | "pending"
  | "demo_only"
  | "verified"
  | "requires_correction"
  | "rejected";

export type OnboardingStage =
  | "account_created"
  | "email_verified"
  | "personal_info_submitted"
  | "documents_received"
  | "under_review"
  | "verified"
  | "needs_correction"
  | "rejected";

export type KycStatus =
  | "not_started"
  | "in_progress"
  | "pending_review"
  | "verified"
  | "requires_correction"
  | "rejected";

export type KycDocumentKind =
  | "identity_document"
  | "proof_of_address"
  | "selfie";

export type KycIdDocumentType =
  | "passport"
  | "national_id"
  | "residence_permit"
  | "drivers_license";

export type KycDocumentStatus =
  | "received"
  | "pending_provider"
  | "under_review"
  | "verified"
  | "rejected"
  | "deleted";

export interface KycDocumentRecord {
  id: string;
  kind: KycDocumentKind;
  documentType: KycIdDocumentType | null;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  status: KycDocumentStatus;
  rejectionReason: string | null;
  retentionUntil: string;
  createdAt: string;
}

export interface KycProfileRecord {
  userId: string;
  onboardingStage: OnboardingStage;
  kycStatus: KycStatus;
  legalFullName: string | null;
  dateOfBirth: string | null;
  residenceCountry: string | null;
  nationality: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  postalCode: string | null;
  city: string | null;
  addressCountry: string | null;
  selectedDocumentType: KycIdDocumentType | null;
  requiresSelfie: boolean;
  requiresProofOfAddress: boolean;
  selfieCapturedAt: string | null;
  providerName: string | null;
  providerCaseId: string | null;
  correctionReason: string | null;
  correctionFields: string[];
  submittedAt: string | null;
  reviewedAt: string | null;
  retentionUntil: string | null;
  updatedAt: string;
}

export interface KycCountryRequirements {
  country: string;
  acceptedDocumentTypes: Array<{
    type: KycIdDocumentType;
    label: string;
    hint: string;
  }>;
  postalCodeLabel: string;
  postalCodePlaceholder: string;
  postalCodeHint: string;
  requiresNationality: boolean;
  requiresSelfie: boolean;
  requiresProofOfAddress: boolean;
  biometricsLegalNotice: string;
}

export interface KycProviderConfigStatus {
  configured: boolean;
  providerName: string | null;
  biometricsEnabled: boolean;
  webhookConfigured: boolean;
}

export interface UserProfile {
  id: string;
  email: string;
  emailVerified: boolean;
  fullName: string;
  avatarUrl: string | null;
  phone: string | null;
  country: string;
  preferredLanguage: LanguageCode;
  timezone: string;
  displayCurrency: CurrencyCode;
  hideBalancesDefault: boolean;
  notifyTransactions: boolean;
  notifySecurity: boolean;
  notifyFxAlerts: boolean;
  compactMode: boolean;
  onboardingStep: number;
  onboardingCompleted: boolean;
  verificationStatus: VerificationStatus;
  dailyTransferLimitMinor: number; // in EUR minor units equivalent
  travelModeCountry: string | null;
  travelModeCurrency: CurrencyCode | null;
  marketingConsent: boolean;
  analyticsConsent: boolean;
  termsAcceptedAt: string | null;
  privacyAcceptedAt: string | null;
  isDemoAccount: boolean;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SessionRecord {
  id: string;
  userId: string;
  deviceLabel: string;
  userAgent: string;
  ipAddress: string;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
  revokedAt: string | null;
  isCurrent?: boolean;
}

export interface WebAuthnCredentialRecord {
  id: string;
  credentialId: string;
  label: string;
  createdAt: string;
  lastUsedAt: string | null;
}

export interface AccountSummary {
  id: string;
  userId: string;
  currency: CurrencyCode;
  accountNumber: string; // clearly demo-prefixed synthetic IBAN/account ref
  status: "active" | "frozen";
  isPrimary: boolean;
  balanceMinor: number; // ALWAYS derived from ledger_entries SUM
  pendingDebitMinor: number;
  availableMinor: number;
  createdAt: string;
}

export interface LedgerEntryRecord {
  id: string;
  transactionId: string;
  accountId: string | null;
  systemAccountCode: string | null;
  currency: CurrencyCode;
  amountMinor: number; // positive = credit, negative = debit; sum per transactionId + currency = 0
  createdAt: string;
}

export interface TransactionRecord {
  id: string;
  reference: string;
  userId: string;
  accountId: string;
  currency: CurrencyCode;
  direction: TransactionDirection;
  type: TransactionType;
  status: TransactionStatus;
  amountMinor: number; // positive integer minor units
  feeMinor: number;
  category: TransactionCategory;
  title: string;
  counterpartyName: string;
  description: string | null;
  cardId: string | null;
  fxQuoteId: string | null;
  fxRateApplied: string | null;
  isSimulated: boolean;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionAccountContext {
  currency: CurrencyCode;
  accountLabel: string;
  maskedNumber: string;
  isPrimary: boolean;
}

export interface TransactionCardContext {
  label: string;
  last4: string;
  kind: CardKind;
}

export interface TransactionBeneficiaryContext {
  id: string;
  name: string;
  bankName: string;
  country: string;
  currency: CurrencyCode;
  maskedAccount: string;
}

export interface TransactionFxContext {
  fromCurrency: CurrencyCode;
  toCurrency: CurrencyCode;
  sourceAmountMinor: number;
  feeMinor: number;
  netSourceAmountMinor: number;
  receiveAmountMinor: number;
  offeredRateDisplay: string;
  providerName: string;
  isSynthetic: boolean;
}

export interface TransactionCapabilities {
  canSettle: boolean;
  canCancel: boolean;
  canFail: boolean;
  canDownloadReceipt: boolean;
  canShare: boolean;
  canCopyReference: boolean;
  canReportProblem: boolean;
  canViewBeneficiary: boolean;
  canRetry: boolean;
  retryHref: string | null;
}

export interface TransactionDetailPayload {
  transaction: TransactionRecord;
  ledgerEntries: LedgerEntryRecord[];
  account: TransactionAccountContext | null;
  card: TransactionCardContext | null;
  beneficiary: TransactionBeneficiaryContext | null;
  fxConversion: TransactionFxContext | null;
  failureReason: string | null;
  completedAt: string | null;
  capabilities: TransactionCapabilities;
}

export interface BeneficiaryRecord {
  id: string;
  userId: string;
  name: string;
  bankName: string;
  accountIdentifier: string;
  currency: CurrencyCode;
  country: string;
  email: string | null;
  isFavorite: boolean;
  createdAt: string;
}

export type CardDesignVariant =
  | "walk_forest"
  | "walk_obsidian"
  | "walk_emerald"
  | "walk_pearl"
  | "walk_pulse";

export type LegacyCardTier =
  | "walk_plus"
  | "walk_premium"
  | "walk_dark"
  | "walk_black";

export type CardTier = CardDesignVariant | LegacyCardTier;
export type CardKind = "virtual" | "physical" | "disposable";
export type CardNetwork = "visa" | "mastercard";
export type CardFunction = "debit" | "credit";
export type CardPlanTier =
  | "standard"
  | "plus"
  | "premium"
  | "metal"
  | "ultra"
  | "special_edition";
export type CardStatus = "active" | "frozen" | "cancelled";
export type CardMaterial =
  | "polymer"
  | "brushed_metal"
  | "matte_titanium"
  | "carbon"
  | "platinum_plated";
export type CardAccent = "emerald" | "forest" | "silver" | "obsidian";
export type CardOrderStatus =
  | "requested_demo"
  | "in_production_demo"
  | "shipped_demo"
  | "delivered_demo";

export type CardColorPreset =
  | "classic_forest"
  | "classic_emerald"
  | "classic_obsidian"
  | "classic_pearl"
  | "classic_ocean"
  | "classic_crimson"
  | "sage_green"
  | "slate_grey"
  | "midnight_blue"
  | "rose_quartz"
  | "metal_black"
  | "metal_gold"
  | "metal_bronze"
  | "metal_silver"
  | "ultra_platinum"
  | "ultra_obsidian_plat"
  | "edition_pulse"
  | "edition_aurora"
  | "lime_edition";

export type CardCustomIcon =
  | "star"
  | "plane"
  | "bolt"
  | "crown"
  | "compass"
  | "mountain"
  | "flame"
  | "diamond"
  | "globe"
  | "shield"
  | "music"
  | "walk"
  | "coffee"
  | "heart"
  | "leaf"
  | "sparkles"
  | "briefcase"
  | "camera"
  | "gamepad"
  | "home";

export type CardCustomIconPosition = "top-right" | "center" | "bottom-left";

export type CardDesignStatus = "default" | "draft" | "saved";

export type CardStudioPattern =
  | "none"
  | "walk_lines"
  | "radial_glow"
  | "geometric_grid"
  | "diagonal_sheen"
  | "topographic";

export type CardStudioTextColor =
  | "auto"
  | "#FFFFFF"
  | "#19D83F"
  | "#003328"
  | "#E2E8F0"
  | "#FDE047"
  | "#0F172A";

export type CardStudioTextAlign = "left" | "center" | "right";
export type CardStudioTextSize = "sm" | "md" | "lg";

export interface CardStudioTextLayer {
  content: string;
  x: number; // normalized 0..100
  y: number; // normalized 0..100
  size: CardStudioTextSize;
  align: CardStudioTextAlign;
  color: CardStudioTextColor;
}

export interface CardStudioIconLayer {
  icon: CardCustomIcon;
  x: number; // normalized 0..100
  y: number; // normalized 0..100
  scale: number; // 0.65..1.8
  color: CardStudioTextColor;
}

export interface CardStudioImageLayer {
  imageData: string; // art:* gallery key or validated data:image/* base64
  opacity: number; // 25..100
  scale: number; // 1.0..2.0
  offsetX: number; // -35..35 (%)
  offsetY: number; // -35..35 (%)
}

export interface CardStudioWatermarkLayer {
  visible: boolean;
  x: number; // normalized 16..84 (50 = exact horizontal center)
  y: number; // normalized 18..82 (50 = exact vertical center)
  scale: number; // 0.55..1.55
  opacity: number; // 20..100 (% intensity)
}

export interface CardStudioDesign {
  version: 1;
  colorPreset: CardColorPreset;
  pattern: CardStudioPattern;
  material: CardMaterial;
  planTier: CardPlanTier;
  network: CardNetwork;
  cardFunction: CardFunction;
  textLayer: CardStudioTextLayer | null;
  iconLayer: CardStudioIconLayer | null;
  imageLayer: CardStudioImageLayer | null;
  watermarkLayer?: CardStudioWatermarkLayer | null;
}

export interface CardRecord {
  id: string;
  userId: string;
  accountId: string;
  label: string;
  holderName: string;
  tier: CardTier;
  kind: CardKind;
  network?: CardNetwork;
  cardFunction?: CardFunction;
  planTier?: CardPlanTier;
  colorPreset?: CardColorPreset;
  customText?: string | null;
  customIcon?: CardCustomIcon | null;
  customIconPosition?: CardCustomIconPosition;
  customImageData?: string | null;
  customImageOpacity?: number;
  studioDesign?: CardStudioDesign | null;
  studioDraft?: CardStudioDesign | null;
  designStatus?: CardDesignStatus;
  designUpdatedAt?: string | null;
  disposableUsesCount?: number;
  issuanceFeePaidMinor?: number;
  issuanceTxId?: string | null;
  status: CardStatus;
  last4: string; // synthetic masked digits only; NEVER real PAN/CVV
  expiryDisplay: string;
  material: CardMaterial;
  accent: CardAccent;
  monthlyLimitMinor: number;
  dailyLimitMinor: number;
  spentThisMonthMinor: number;
  onlinePaymentsEnabled: boolean;
  internationalEnabled: boolean;
  contactlessEnabled: boolean;
  atmEnabled: boolean;
  orderStatus: CardOrderStatus | null;
  shippingCity: string | null;
  createdAt: string;
}

export interface CardPaymentReceipt {
  transactionId: string;
  reference: string;
  chargedMinor: number;
  currency: CurrencyCode;
  eurTotalMinor: number;
  breakdown: {
    planBaseFeeMinor: number;
    customizationFeeMinor: number;
    shippingFeeMinor: number;
  };
}

export interface AuthorizedCardRevealData {
  cardId: string;
  holderName: string;
  maskedPan: string;
  last4: string;
  expiryDisplay: string;
  fullPanAvailable: boolean;
  fullPan?: string | null;
  fullPanNotice: string;
  cvvAvailable: boolean;
  cvv?: string | null;
  cvvNotice: string;
  network: CardNetwork | null;
  cardFunction: CardFunction;
  kind: CardKind;
  status: CardStatus;
  isDemoMode: boolean;
  ttlSeconds: number;
  revealedAt: string;
  expiresAt: string;
}

export interface ExchangeRateRecord {
  baseCurrency: CurrencyCode;
  quoteCurrency: CurrencyCode;
  marketRateScaled: number; // scaled by 1_000_000 (6 decimal precision)
  walkSpreadBps: number; // basis points (e.g., 35 = 0.35%)
  feeBps: number; // transparent commission in bps
  minFeeMinor: number; // minimum fee in base currency minor units
  providerName: string;
  isSynthetic: boolean;
  updatedAt: string;
}

export interface ExchangeQuoteRecord {
  id: string;
  userId: string;
  fromCurrency: CurrencyCode;
  toCurrency: CurrencyCode;
  sourceAmountMinor: number;
  marketRateScaled: number;
  offeredRateScaled: number;
  feeMinor: number;
  netSourceAmountMinor: number;
  estimatedReceiveMinor: number;
  providerName: string;
  isSynthetic: boolean;
  status: "active" | "executed" | "expired";
  createdAt: string;
  expiresAt: string;
}

export interface BudgetRecord {
  id: string;
  userId: string;
  category: TransactionCategory;
  currency: CurrencyCode;
  monthlyLimitMinor: number;
  spentMinor: number; // derived from real transactions this month
  transactionCount: number;
}

export interface ScheduledPaymentRecord {
  id: string;
  userId: string;
  accountId: string;
  merchantName: string;
  serviceRef: string;
  category: TransactionCategory;
  currency: CurrencyCode;
  amountMinor: number;
  frequency: "once" | "monthly";
  nextRunAt: string;
  status: "scheduled" | "executed" | "cancelled";
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  category: "transaction" | "security" | "budget" | "card" | "system";
  title: string;
  body: string;
  readAt: string | null;
  actionHref: string | null;
  createdAt: string;
}

export interface SecurityEventRecord {
  id: string;
  userId: string;
  eventType: string;
  severity: "info" | "warning" | "critical";
  summary: string;
  ipAddress: string;
  userAgent: string;
  createdAt: string;
}

export interface AuditEventRecord {
  id: string;
  userId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  status: "success" | "failure" | "pending";
  details: string;
  createdAt: string;
}

export interface SupportTicketRecord {
  id: string;
  userId: string;
  subject: string;
  category: string;
  transactionRef: string | null;
  message: string;
  status: "open" | "in_review" | "resolved";
  createdAt: string;
}

export interface DashboardAnalytics {
  displayCurrency: CurrencyCode;
  totalBalanceDisplayMinor: number;
  totalAvailableDisplayMinor?: number;
  totalPendingDebitDisplayMinor?: number;
  previousPeriodBalanceDisplayMinor: number | null;
  periodDeltaPercent: number | null;
  inflowsThisMonthDisplayMinor: number;
  outflowsThisMonthDisplayMinor: number;
  netCashflowDisplayMinor: number;
  rangeDays?: number;
  periodStartDate?: string;
  periodEndDate?: string;
  hasMultiCurrencyAccounts?: boolean;
  accounts: Array<
    AccountSummary & {
      equivalentDisplayMinor: number;
    }
  >;
  balanceSeries: Array<{
    date: string;
    label: string;
    balanceMinor: number;
  }>;
  cashflowSeries: Array<{
    month: string;
    label: string;
    inflowsMinor: number;
    outflowsMinor: number;
  }>;
  expensesByCategory: Array<{
    category: TransactionCategory;
    amountMinor: number;
    percentage: number;
    count: number;
  }>;
  currencyDistribution: Array<{
    currency: CurrencyCode;
    balanceMinor: number;
    displayMinor: number;
    percentage: number;
  }>;
  recentTransactions: TransactionRecord[];
  rateMetadata: {
    providerName: string;
    isSynthetic: boolean;
    updatedAt: string;
  };
  methodologyNote: string;
}
