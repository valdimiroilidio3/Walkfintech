import { z } from "zod";
import { parseIdentifier } from "./identifier";
import {
  EXPENSE_CATEGORIES,
  SUPPORTED_CURRENCIES,
  SUPPORTED_LANGUAGES,
  SUPPORTED_TIMEZONE_VALUES,
} from "./types";

export const currencySchema = z.enum(SUPPORTED_CURRENCIES, {
  errorMap: () => ({
    message:
      "Moeda de apresentação não suportada. Escolhe EUR, USD, GBP ou MZN.",
  }),
});
export const categorySchema = z.enum(EXPENSE_CATEGORIES);
export const languageSchema = z.enum(SUPPORTED_LANGUAGES, {
  errorMap: () => ({
    message: "Idioma preferido não suportado.",
  }),
});

const SAFE_AVATAR_DATA_URL_REGEX =
  /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/;

const PHONE_ALLOWED_CHARS_REGEX = /^\+?[0-9\s\-()]+$/;
const CONTROL_CHARS_REGEX = /[\u0000-\u001F\u007F]/;

function normalizeWhitespace(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

function isValidInternationalPhone(value: string): boolean {
  const normalized = normalizeWhitespace(value);
  if (normalized.length === 0) return true;
  if (normalized.length > 32) return false;
  if (!PHONE_ALLOWED_CHARS_REGEX.test(normalized)) return false;
  const digits = normalized.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

export const passwordSchema = z
  .string()
  .min(10, "A palavra-passe deve ter pelo menos 10 caracteres.")
  .max(128, "A palavra-passe é demasiado longa.")
  .regex(/[A-Z]/, "Inclui pelo menos uma letra maiúscula.")
  .regex(/[a-z]/, "Inclui pelo menos uma letra minúscula.")
  .regex(/[0-9]/, "Inclui pelo menos um dígito.");

const BASIC_EMAIL_SCHEMA_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function isValidEmailOrPhoneIdentifier(value: string): boolean {
  // Same rule as the login field and both stores: any common phone formatting
  // and any e-mail casing is accepted, malformed input is not.
  return parseIdentifier(value) !== null;
}

export const registerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Introduz o teu nome completo.")
    .max(100, "Nome demasiado longo."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Introduz um endereço de e-mail válido."),
  phone: z
    .string()
    .optional()
    .nullable()
    .transform((val) => {
      if (!val) return null;
      const cleaned = normalizeWhitespace(val);
      return cleaned.length > 0 ? cleaned : null;
    })
    .refine(
      (val) => val === null || isValidInternationalPhone(val),
      "Introduz um número de telefone válido com 7 a 15 dígitos (ex.: +351 912 345 678)."
    ),
  password: passwordSchema,
  country: z.string().trim().min(2).max(60).default("Portugal"),
  acceptTerms: z.literal(true, {
    errorMap: () => ({
      message: "É necessário aceitar os Termos e a Política de Privacidade.",
    }),
  }),
});

export const loginSchema = z
  .object({
    identifier: z.string().trim().optional(),
    email: z.string().trim().optional(),
    password: z.string().min(1, "Introduz a tua palavra-passe."),
    rememberMe: z.boolean().optional().default(true),
  })
  .superRefine((data, ctx) => {
    const raw = (data.identifier ?? data.email ?? "").trim();
    if (!raw || !isValidEmailOrPhoneIdentifier(raw)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["identifier"],
        message: "Introduz um e-mail ou número de telefone válido.",
      });
    }
  })
  .transform((data) => {
    const raw = (data.identifier ?? data.email ?? "").trim();
    return {
      identifier: raw.includes("@") ? raw.toLowerCase() : normalizeWhitespace(raw),
      email: raw.includes("@") ? raw.toLowerCase() : normalizeWhitespace(raw),
      password: data.password,
      rememberMe: data.rememberMe,
    };
  });

export const forgotPasswordSchema = z
  .object({
    identifier: z.string().trim().optional(),
    email: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    const raw = (data.identifier ?? data.email ?? "").trim();
    if (!raw || !isValidEmailOrPhoneIdentifier(raw)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["identifier"],
        message: "Introduz um e-mail ou número de telefone válido.",
      });
    }
  })
  .transform((data) => {
    const raw = (data.identifier ?? data.email ?? "").trim();
    return {
      identifier: raw.includes("@") ? raw.toLowerCase() : normalizeWhitespace(raw),
      email: raw.includes("@") ? raw.toLowerCase() : normalizeWhitespace(raw),
    };
  });

export const pinCodeSchema = z
  .string()
  .regex(/^\d{4}$/, "O PIN deve conter exatamente 4 dígitos numéricos.");

export const pinSetupSchema = z
  .object({
    pin: pinCodeSchema,
    confirmPin: pinCodeSchema,
  })
  .refine((data) => data.pin === data.confirmPin, {
    path: ["confirmPin"],
    message: "Os PINs introduzidos não coincidem.",
  });

export const pinVerifySchema = z.object({
  pin: pinCodeSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string().min(16, "Token de recuperação inválido."),
  newPassword: passwordSchema,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Introduz a palavra-passe atual."),
  newPassword: passwordSchema,
});

export const onboardingUpdateSchema = z.object({
  step: z.number().int().min(1).max(6),
  fullName: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(32).optional().nullable(),
  country: z.string().trim().min(2).max(60).optional(),
  displayCurrency: currencySchema.optional(),
  dailyTransferLimitMinor: z
    .number()
    .int()
    .min(10_000)
    .max(10_000_000)
    .optional(),
  marketingConsent: z.boolean().optional(),
  analyticsConsent: z.boolean().optional(),
  complete: z.boolean().optional(),
  seedDemoFunds: z.boolean().optional(),
});

export const fxQuoteRequestSchema = z.object({
  fromCurrency: currencySchema,
  toCurrency: currencySchema,
  sourceAmountMinor: z
    .number()
    .int()
    .positive("O montante deve ser superior a zero.")
    .max(100_000_000, "Montante excede o limite de demonstração."),
  simulateUnavailable: z.boolean().optional().default(false),
});

export const fxExecuteSchema = z.object({
  quoteId: z.string().min(1, "Cotação em falta."),
});

export const transferCreateSchema = z.object({
  kind: z.enum(["beneficiary", "own_account"]),
  fromAccountId: z.string().min(1, "Seleciona a conta de origem."),
  toAccountId: z.string().optional(),
  beneficiaryId: z.string().optional(),
  amountMinor: z
    .number()
    .int()
    .positive("O montante deve ser superior a zero.")
    .max(50_000_000, "Montante excede o limite de demonstração."),
  description: z.string().trim().max(140).optional().default(""),
  demoScenario: z
    .enum(["success", "pending", "timeout_reconcile", "fail"])
    .optional()
    .default("success"),
});

export const beneficiarySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nome do beneficiário obrigatório.")
    .max(100),
  bankName: z.string().trim().min(2, "Instituição bancária obrigatória.").max(80),
  accountIdentifier: z
    .string()
    .trim()
    .min(8, "Identificador/IBAN demasiado curto.")
    .max(40),
  currency: currencySchema,
  country: z.string().trim().min(2).max(60),
  email: z
    .string()
    .trim()
    .email("E-mail inválido.")
    .optional()
    .or(z.literal("")),
  isFavorite: z.boolean().optional().default(false),
});

const CARD_TIER_VALUES = [
  "walk_forest",
  "walk_obsidian",
  "walk_emerald",
  "walk_pearl",
  "walk_pulse",
  "walk_plus",
  "walk_premium",
  "walk_dark",
  "walk_black",
] as const;

const CARD_KIND_VALUES = ["virtual", "physical", "disposable"] as const;
const CARD_NETWORK_VALUES = ["visa", "mastercard"] as const;
const CARD_FUNCTION_VALUES = ["debit", "credit"] as const;
const CARD_PLAN_TIER_VALUES = [
  "standard",
  "plus",
  "premium",
  "metal",
  "ultra",
  "special_edition",
] as const;
const CARD_MATERIAL_VALUES = [
  "polymer",
  "brushed_metal",
  "matte_titanium",
  "carbon",
  "platinum_plated",
] as const;
const CARD_COLOR_PRESET_VALUES = [
  "classic_forest",
  "classic_emerald",
  "classic_obsidian",
  "classic_pearl",
  "classic_ocean",
  "classic_crimson",
  "sage_green",
  "slate_grey",
  "midnight_blue",
  "rose_quartz",
  "metal_black",
  "metal_gold",
  "metal_bronze",
  "metal_silver",
  "ultra_platinum",
  "ultra_obsidian_plat",
  "edition_pulse",
  "edition_aurora",
] as const;
const CARD_CUSTOM_ICON_VALUES = [
  "star",
  "plane",
  "bolt",
  "crown",
  "compass",
  "mountain",
  "flame",
  "diamond",
  "globe",
  "shield",
  "music",
  "walk",
  "coffee",
  "heart",
  "leaf",
  "sparkles",
  "briefcase",
  "camera",
  "gamepad",
  "home",
] as const;
const CARD_ICON_POSITION_VALUES = [
  "top-right",
  "center",
  "bottom-left",
] as const;
const CARD_STUDIO_PATTERN_VALUES = [
  "none",
  "walk_lines",
  "radial_glow",
  "geometric_grid",
  "diagonal_sheen",
  "topographic",
] as const;
const CARD_STUDIO_TEXT_COLOR_VALUES = [
  "auto",
  "#FFFFFF",
  "#19D83F",
  "#003328",
  "#E2E8F0",
  "#FDE047",
  "#0F172A",
] as const;

const SAFE_CARD_ART_KEY_REGEX =
  /^art:(emerald_silk|lisbon_lines|obsidian_gold|aurora_mesh|botanical_leaf)$/;

function hasSensitiveCardDigits(val: string): boolean {
  const digits = val.replace(/[\s\-•*]/g, "");
  if (/\d{13,19}/.test(digits)) return true;
  if (/\b(?:cvv|cvc|pin)\s*[:=#-]?\s*\d{3,4}\b/i.test(val)) return true;
  return false;
}

const customCardImageSchema = z
  .string()
  .max(420_000, "A imagem personalizada excede o limite permitido (300 KB).")
  .refine(
    (val) =>
      val === "" ||
      SAFE_CARD_ART_KEY_REGEX.test(val) ||
      SAFE_AVATAR_DATA_URL_REGEX.test(val),
    "Formato de imagem inválido. Carrega PNG, JPEG ou WebP (máx. 300 KB) ou escolhe da galeria."
  )
  .nullable()
  .optional();

const customCardTextSchema = z
  .string()
  .refine(
    (val) => !CONTROL_CHARS_REGEX.test(val),
    "O texto gravado contém caracteres inválidos."
  )
  .transform((val) => val.trim())
  .refine(
    (val) => val.length <= 24,
    "O texto gravado no cartão pode ter no máximo 24 caracteres."
  )
  .refine(
    (val) => !hasSensitiveCardDigits(val),
    "Não insiras números de cartão (PAN), CVV ou códigos PIN no texto personalizado."
  )
  .nullable()
  .optional();

export const cardStudioTextLayerSchema = z
  .object({
    content: z
      .string()
      .refine(
        (val) => !CONTROL_CHARS_REGEX.test(val),
        "O texto personalizado contém caracteres inválidos."
      )
      .transform((val) => val.trim())
      .refine((val) => val.length >= 1 && val.length <= 24, {
        message: "O texto personalizado deve ter entre 1 e 24 caracteres.",
      })
      .refine((val) => !hasSensitiveCardDigits(val), {
        message:
          "Por segurança, não incluas números completos de cartão (PAN), CVV ou PIN no design.",
      }),
    x: z.number().min(0).max(100),
    y: z.number().min(0).max(100),
    size: z.enum(["sm", "md", "lg"]).default("md"),
    align: z.enum(["left", "center", "right"]).default("center"),
    color: z.enum(CARD_STUDIO_TEXT_COLOR_VALUES).default("auto"),
  })
  .strict();

export const cardStudioIconLayerSchema = z
  .object({
    icon: z.enum(CARD_CUSTOM_ICON_VALUES),
    x: z.number().min(0).max(100),
    y: z.number().min(0).max(100),
    scale: z.number().min(0.65).max(1.8).default(1),
    color: z.enum(CARD_STUDIO_TEXT_COLOR_VALUES).default("auto"),
  })
  .strict();

export const cardStudioImageLayerSchema = z
  .object({
    imageData: z
      .string()
      .min(1)
      .max(420_000, "A imagem personalizada excede o limite permitido (300 KB).")
      .refine(
        (val) =>
          SAFE_CARD_ART_KEY_REGEX.test(val) ||
          SAFE_AVATAR_DATA_URL_REGEX.test(val),
        "Formato de imagem inválido. Usa PNG, JPEG ou WebP (máx. 300 KB) ou arte da galeria."
      ),
    opacity: z.number().int().min(25).max(100).default(85),
    scale: z.number().min(1).max(2).default(1),
    offsetX: z.number().min(-35).max(35).default(0),
    offsetY: z.number().min(-35).max(35).default(0),
  })
  .strict();

export const cardStudioWatermarkLayerSchema = z
  .object({
    visible: z.boolean().default(true),
    x: z.number().min(10).max(90).default(50),
    y: z.number().min(10).max(90).default(50),
    scale: z.number().min(0.4).max(1.8).default(1),
    opacity: z.number().int().min(20).max(100).default(100),
  })
  .strict();

export const cardStudioDesignSchema = z
  .object({
    version: z.literal(1),
    colorPreset: z.enum(CARD_COLOR_PRESET_VALUES),
    pattern: z.enum(CARD_STUDIO_PATTERN_VALUES).default("none"),
    material: z.enum(CARD_MATERIAL_VALUES),
    planTier: z.enum(CARD_PLAN_TIER_VALUES),
    network: z.enum(CARD_NETWORK_VALUES),
    cardFunction: z.enum(CARD_FUNCTION_VALUES),
    textLayer: cardStudioTextLayerSchema.nullable().default(null),
    iconLayer: cardStudioIconLayerSchema.nullable().default(null),
    imageLayer: cardStudioImageLayerSchema.nullable().default(null),
    watermarkLayer: cardStudioWatermarkLayerSchema.nullable().optional(),
  })
  .strict();

export const cardStudioDraftSchema = z
  .object({
    draft: cardStudioDesignSchema,
  })
  .strict();

export const cardCreateSchema = z.object({
  accountId: z.string().min(1),
  paymentAccountId: z.string().min(1).optional(),
  label: z.string().trim().min(2, "Dá um nome ao cartão.").max(40),
  holderName: z.string().trim().min(2).max(42).optional(),
  tier: z.enum(CARD_TIER_VALUES).default("walk_forest"),
  kind: z.enum(CARD_KIND_VALUES),
  network: z.enum(CARD_NETWORK_VALUES).default("visa"),
  cardFunction: z.enum(CARD_FUNCTION_VALUES).default("debit"),
  planTier: z.enum(CARD_PLAN_TIER_VALUES).default("standard"),
  colorPreset: z.enum(CARD_COLOR_PRESET_VALUES).optional(),
  customText: customCardTextSchema,
  customIcon: z.enum(CARD_CUSTOM_ICON_VALUES).nullable().optional(),
  customIconPosition: z.enum(CARD_ICON_POSITION_VALUES).default("top-right"),
  customImageData: customCardImageSchema,
  customImageOpacity: z.number().int().min(25).max(100).default(85),
  material: z.enum(CARD_MATERIAL_VALUES).optional(),
  accent: z.enum(["emerald", "forest", "silver", "obsidian"]).default("emerald"),
  monthlyLimitMinor: z.number().int().min(5_000).max(5_000_000).default(200_000),
  dailyLimitMinor: z.number().int().min(2_000).max(1_000_000).default(50_000),
  shippingCity: z.string().trim().max(80).optional(),
});

export const cardUpdateSchema = z.object({
  status: z.enum(["active", "frozen", "cancelled"]).optional(),
  label: z.string().trim().min(2).max(40).optional(),
  holderName: z.string().trim().min(2).max(42).optional(),
  tier: z.enum(CARD_TIER_VALUES).optional(),
  network: z.enum(CARD_NETWORK_VALUES).optional(),
  cardFunction: z.enum(CARD_FUNCTION_VALUES).optional(),
  planTier: z.enum(CARD_PLAN_TIER_VALUES).optional(),
  colorPreset: z.enum(CARD_COLOR_PRESET_VALUES).optional(),
  customText: customCardTextSchema,
  customIcon: z.enum(CARD_CUSTOM_ICON_VALUES).nullable().optional(),
  customIconPosition: z.enum(CARD_ICON_POSITION_VALUES).optional(),
  customImageData: customCardImageSchema,
  customImageOpacity: z.number().int().min(25).max(100).optional(),
  studioDesign: cardStudioDesignSchema.nullable().optional(),
  paymentAccountId: z.string().min(1).optional(),
  material: z.enum(CARD_MATERIAL_VALUES).optional(),
  accent: z.enum(["emerald", "forest", "silver", "obsidian"]).optional(),
  monthlyLimitMinor: z.number().int().min(5_000).max(5_000_000).optional(),
  dailyLimitMinor: z.number().int().min(2_000).max(1_000_000).optional(),
  onlinePaymentsEnabled: z.boolean().optional(),
  internationalEnabled: z.boolean().optional(),
  contactlessEnabled: z.boolean().optional(),
  atmEnabled: z.boolean().optional(),
  advanceOrderDemo: z.boolean().optional(),
});

export const cardRegenerateSchema = z.object({
  reason: z.enum(["manual", "simulated_purchase"]).default("manual"),
});

export const servicePaymentSchema = z.object({
  accountId: z.string().min(1),
  merchantName: z.string().trim().min(2, "Entidade obrigatória.").max(80),
  serviceRef: z.string().trim().min(3, "Referência obrigatória.").max(40),
  category: categorySchema,
  amountMinor: z.number().int().positive().max(20_000_000),
  scheduleMode: z.enum(["now", "scheduled"]).default("now"),
  frequency: z.enum(["once", "monthly"]).default("once"),
  nextRunAt: z.string().optional(),
});

export const budgetUpsertSchema = z.object({
  category: categorySchema,
  currency: currencySchema,
  monthlyLimitMinor: z.number().int().min(1_000).max(100_000_000),
});

export const profileUpdateSchema = z
  .object({
    fullName: z
      .string()
      .refine(
        (val) => !CONTROL_CHARS_REGEX.test(val),
        "O nome completo contém caracteres inválidos."
      )
      .transform(normalizeWhitespace)
      .refine(
        (val) => val.length >= 2,
        "O nome completo deve ter pelo menos 2 caracteres."
      )
      .refine(
        (val) => val.length <= 100,
        "O nome completo não pode exceder 100 caracteres."
      )
      .optional(),
    avatarUrl: z
      .string()
      .max(350_000, "A fotografia de perfil excede o limite permitido (250 KB).")
      .regex(
        SAFE_AVATAR_DATA_URL_REGEX,
        "Formato de imagem inválido. Utiliza PNG, JPEG ou WebP."
      )
      .optional()
      .nullable(),
    phone: z
      .string()
      .refine(
        (val) => !CONTROL_CHARS_REGEX.test(val),
        "O número de telemóvel contém caracteres inválidos."
      )
      .transform(normalizeWhitespace)
      .refine(
        (val) => val.length <= 32,
        "Número de telemóvel demasiado longo."
      )
      .refine(
        isValidInternationalPhone,
        "Introduz um número de telemóvel válido com 7 a 15 dígitos (ex.: +351 912 345 678)."
      )
      .optional()
      .nullable(),
    country: z
      .string()
      .refine(
        (val) => !CONTROL_CHARS_REGEX.test(val),
        "O país de residência contém caracteres inválidos."
      )
      .transform(normalizeWhitespace)
      .refine((val) => val.length >= 2, "Indica o país de residência.")
      .refine((val) => val.length <= 60, "Nome de país demasiado longo.")
      .optional(),
    preferredLanguage: languageSchema.optional(),
    timezone: z
      .string()
      .trim()
      .refine(
        (tz) =>
          SUPPORTED_TIMEZONE_VALUES.includes(
            tz as (typeof SUPPORTED_TIMEZONE_VALUES)[number]
          ),
        "Seleciona um fuso horário suportado."
      )
      .optional(),
    displayCurrency: currencySchema.optional(),
    hideBalancesDefault: z.boolean().optional(),
    notifyTransactions: z.boolean().optional(),
    notifySecurity: z.boolean().optional(),
    notifyFxAlerts: z.boolean().optional(),
    compactMode: z.boolean().optional(),
    dailyTransferLimitMinor: z
      .number()
      .int("O limite diário deve ser um número inteiro.")
      .min(10_000, "O limite diário mínimo é 100,00 EUR.")
      .max(10_000_000, "O limite diário máximo em demonstração é 100.000,00 EUR.")
      .optional(),
    travelModeCountry: z
      .string()
      .refine(
        (val) => !CONTROL_CHARS_REGEX.test(val),
        "País de viagem inválido."
      )
      .transform(normalizeWhitespace)
      .refine((val) => val.length <= 60, "País de viagem demasiado longo.")
      .optional()
      .nullable(),
    travelModeCurrency: currencySchema.optional().nullable(),
    marketingConsent: z.boolean().optional(),
    analyticsConsent: z.boolean().optional(),
  })
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    "Indica pelo menos um campo válido para atualizar."
  );

export const closeAccountSchema = z.object({
  currentPassword: z
    .string()
    .min(1, "Introduz a tua palavra-passe atual para confirmar."),
  confirmationText: z.literal("ENCERRAR", {
    errorMap: () => ({
      message: 'Escreve exatamente "ENCERRAR" para confirmar o encerramento.',
    }),
  }),
});

export const contactFormSchema = z.object({
  name: z.string().trim().min(2, "Nome obrigatório.").max(100),
  email: z.string().trim().email("E-mail inválido."),
  topic: z.string().trim().min(2).max(80),
  message: z
    .string()
    .trim()
    .min(10, "Escreve uma mensagem com pelo menos 10 caracteres.")
    .max(2000),
});

export const supportTicketSchema = z.object({
  subject: z.string().trim().min(4, "Assunto obrigatório.").max(120),
  category: z.string().trim().min(2).max(60),
  transactionRef: z.string().trim().max(40).optional().nullable(),
  message: z.string().trim().min(10, "Descreve o pedido com mais detalhe.").max(2000),
});
