import type {
  CardAccent,
  CardDesignVariant,
  CardMaterial,
  CardTier,
} from "./types";

/**
 * Centralized WALK Fintech Design System Tokens
 * Preserves the official WALK chromatic palette while providing consistent
 * elevation, material roughness, 3D depth, and motion curves across the app.
 */
export const WALK_BRAND_TOKENS = {
  colors: {
    white: "#FFFFFF",
    walkGreen: "#008542",
    walkGreenHover: "#006D35",
    walkGreenBright: "#19D83F",
    forest: "#003328",
    forestDeep: "#041C16",
    obsidian: "#0F0F0F",
    graphite: "#1B1F1D",
    pearl: "#F7FAF8",
    pearlEdge: "#D5E2DA",
    silver: "#CBD5DF",
  },
  radii: {
    card: "1.25rem",
    chip: "0.42rem",
    surface: "1.25rem",
    control: "0.75rem",
    pill: "9999px",
  },
  spacing: {
    cardPaddingDesktop: "1.5rem",
    cardPaddingCompact: "1.15rem",
  },
  depth3d: {
    perspectivePx: 1200,
    maxTiltXDeg: 10.5,
    maxTiltYDeg: 13,
    hoverLiftPx: 5,
    parallaxArtworkPx: 8,
    parallaxContentPx: 4,
    edgeThicknessPx: 3,
  },
  motion: {
    easeStandard: [0.22, 1, 0.36, 1] as const,
    flipDurationMs: 620,
    tiltReturnDurationMs: 360,
    selectorDurationMs: 220,
  },
  shadows: {
    cardDark:
      "0 28px 54px -18px rgba(3, 12, 8, 0.62), 0 8px 18px -6px rgba(3, 12, 8, 0.42)",
    cardLight:
      "0 24px 48px -18px rgba(0, 35, 25, 0.24), 0 8px 18px -6px rgba(0, 35, 25, 0.14)",
    cardElevatedDark:
      "0 36px 68px -18px rgba(3, 12, 8, 0.72), 0 12px 24px -8px rgba(0, 133, 66, 0.18)",
    cardElevatedLight:
      "0 30px 56px -18px rgba(0, 35, 25, 0.3), 0 10px 22px -8px rgba(0, 133, 66, 0.14)",
  },
  typography: {
    sans: "var(--font-sans)",
    mono: "var(--font-mono)",
  },
} as const;

export type WalkChipFinish = "satin-gold" | "brushed-silver" | "titanium-dark" | "dual-pulse";

export interface WalkCardVariantSpec {
  id: CardDesignVariant;
  name: string;
  edition: string;
  badgeText: string;
  tagline: string;
  description: string;
  recommendedKind: "physical" | "virtual" | "both";
  defaultMaterial: CardMaterial;
  defaultAccent: CardAccent;
  isLightSurface: boolean;
  chipFinish: WalkChipFinish;
  surfaceGradient: string;
  backGradient: string;
  borderColor: string;
  edgeCoreColor: string;
  topHighlightColor: string;
  specularColor: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  swatchBackground: string;
  swatchText: string;
  swatchBorder: string;
}

export const WALK_CARD_VARIANTS: Record<CardDesignVariant, WalkCardVariantSpec> = {
  walk_forest: {
    id: "walk_forest",
    name: "WALK Forest",
    edition: "Signature",
    badgeText: "WALK FOREST · SIGNATURE",
    tagline: "Verde floresta mate com relevo subtil e linhas de circulação",
    description:
      "Fundo verde floresta profundo em acabamento mate acetinado, símbolo WALK em relevo discreto, linhas geométricas de fluxo e reflexos verdes controlados.",
    recommendedKind: "physical",
    defaultMaterial: "matte_titanium",
    defaultAccent: "emerald",
    isLightSurface: false,
    chipFinish: "satin-gold",
    surfaceGradient:
      "linear-gradient(138deg, #044637 0%, #003328 48%, #021E17 100%)",
    backGradient:
      "linear-gradient(142deg, #03392D 0%, #00271E 54%, #021712 100%)",
    borderColor: "rgba(116, 214, 165, 0.24)",
    edgeCoreColor: "#005E37",
    topHighlightColor: "rgba(0, 180, 96, 0.72)",
    specularColor: "rgba(124, 240, 178, 0.16)",
    textPrimary: "#FFFFFF",
    textSecondary: "rgba(236, 248, 242, 0.78)",
    textMuted: "rgba(205, 232, 218, 0.56)",
    swatchBackground: "linear-gradient(135deg, #044637 0%, #00221A 100%)",
    swatchText: "#FFFFFF",
    swatchBorder: "rgba(116, 214, 165, 0.35)",
  },
  walk_obsidian: {
    id: "walk_obsidian",
    name: "WALK Obsidian",
    edition: "Black",
    badgeText: "WALK OBSIDIAN · BLACK",
    tagline: "Preto grafite profundo com verniz localizado e metal escovado",
    description:
      "Preto profundo com nuances de grafite, símbolo WALK em baixo-relevo, geometria discreta em verniz localizado e chip metálico escovado com reflexos de aresta.",
    recommendedKind: "physical",
    defaultMaterial: "brushed_metal",
    defaultAccent: "obsidian",
    isLightSurface: false,
    chipFinish: "titanium-dark",
    surfaceGradient:
      "linear-gradient(135deg, #1E2120 0%, #0F0F0F 52%, #070808 100%)",
    backGradient:
      "linear-gradient(142deg, #181A19 0%, #0C0D0D 55%, #050606 100%)",
    borderColor: "rgba(255, 255, 255, 0.14)",
    edgeCoreColor: "#29332D",
    topHighlightColor: "rgba(216, 226, 220, 0.45)",
    specularColor: "rgba(255, 255, 255, 0.12)",
    textPrimary: "#FFFFFF",
    textSecondary: "rgba(235, 238, 236, 0.76)",
    textMuted: "rgba(195, 203, 198, 0.52)",
    swatchBackground: "linear-gradient(135deg, #1E2120 0%, #070808 100%)",
    swatchText: "#FFFFFF",
    swatchBorder: "rgba(255, 255, 255, 0.18)",
  },
  walk_emerald: {
    id: "walk_emerald",
    name: "WALK Emerald",
    edition: "Digital",
    badgeText: "WALK EMERALD · DIGITAL",
    tagline: "Verde WALK vibrante para cartões virtuais e fluxos digitais",
    description:
      "Verde WALK em transição limpa para verde floresta, padrão gráfico inspirado em fluxos financeiros e detalhes luminosos subtis desenhados para uso digital.",
    recommendedKind: "virtual",
    defaultMaterial: "polymer",
    defaultAccent: "emerald",
    isLightSurface: false,
    chipFinish: "brushed-silver",
    surfaceGradient:
      "linear-gradient(132deg, #009B4D 0%, #008542 42%, #003328 100%)",
    backGradient:
      "linear-gradient(138deg, #007E3E 0%, #004A30 56%, #00281F 100%)",
    borderColor: "rgba(167, 245, 200, 0.34)",
    edgeCoreColor: "#14B85B",
    topHighlightColor: "rgba(167, 255, 204, 0.8)",
    specularColor: "rgba(210, 255, 228, 0.2)",
    textPrimary: "#FFFFFF",
    textSecondary: "rgba(242, 255, 247, 0.84)",
    textMuted: "rgba(220, 248, 232, 0.65)",
    swatchBackground: "linear-gradient(135deg, #009B4D 0%, #003328 100%)",
    swatchText: "#FFFFFF",
    swatchBorder: "rgba(167, 245, 200, 0.42)",
  },
  walk_pearl: {
    id: "walk_pearl",
    name: "WALK Pearl",
    edition: "Minimal",
    badgeText: "WALK PEARL · MINIMAL",
    tagline: "Branco pérola arquitetónico com linhas finas e alto contraste",
    description:
      "Superfície branco pérola de elevada pureza, tipografia escura de alto contraste, símbolo WALK contrastante, linhas geométricas finas e chip prateado discreto.",
    recommendedKind: "both",
    defaultMaterial: "polymer",
    defaultAccent: "silver",
    isLightSurface: true,
    chipFinish: "brushed-silver",
    surfaceGradient:
      "linear-gradient(136deg, #FFFFFF 0%, #F4F7F5 54%, #E6EFEA 100%)",
    backGradient:
      "linear-gradient(140deg, #F7FAF8 0%, #EDF3EF 56%, #E2EBE6 100%)",
    borderColor: "rgba(0, 51, 40, 0.16)",
    edgeCoreColor: "#B7C9BF",
    topHighlightColor: "rgba(255, 255, 255, 0.95)",
    specularColor: "rgba(255, 255, 255, 0.68)",
    textPrimary: "#0F0F0F",
    textSecondary: "#244337",
    textMuted: "#556860",
    swatchBackground: "linear-gradient(135deg, #FFFFFF 0%, #E1ECE6 100%)",
    swatchText: "#003328",
    swatchBorder: "rgba(0, 51, 40, 0.2)",
  },
  walk_pulse: {
    id: "walk_pulse",
    name: "WALK Pulse",
    edition: "Limited Edition",
    badgeText: "WALK PULSE · LIMITED",
    tagline: "Composição cinética experimental em preto, verde e metal",
    description:
      "Edição visual limitada com arcos orbitais abstratos inspirados em conectividade global, contraste controlado entre preto profundo, verde WALK e reflexos metálicos.",
    recommendedKind: "both",
    defaultMaterial: "carbon",
    defaultAccent: "emerald",
    isLightSurface: false,
    chipFinish: "dual-pulse",
    surfaceGradient:
      "linear-gradient(134deg, #0D1612 0%, #0F0F0F 44%, #022B1E 78%, #004E30 100%)",
    backGradient:
      "linear-gradient(138deg, #0B120F 0%, #090A0A 52%, #02281C 100%)",
    borderColor: "rgba(25, 216, 63, 0.34)",
    edgeCoreColor: "#008542",
    topHighlightColor: "rgba(25, 216, 63, 0.78)",
    specularColor: "rgba(25, 216, 63, 0.16)",
    textPrimary: "#FFFFFF",
    textSecondary: "rgba(232, 248, 238, 0.82)",
    textMuted: "rgba(180, 216, 194, 0.6)",
    swatchBackground:
      "linear-gradient(135deg, #0F0F0F 0%, #022B1E 62%, #008542 100%)",
    swatchText: "#FFFFFF",
    swatchBorder: "rgba(25, 216, 63, 0.44)",
  },
};

export const WALK_CARD_VARIANT_LIST: WalkCardVariantSpec[] = [
  WALK_CARD_VARIANTS.walk_forest,
  WALK_CARD_VARIANTS.walk_obsidian,
  WALK_CARD_VARIANTS.walk_emerald,
  WALK_CARD_VARIANTS.walk_pearl,
  WALK_CARD_VARIANTS.walk_pulse,
];

/**
 * Resolves both new visual edition keys and legacy persisted DB card tiers
 * deterministically without requiring destructive database migrations.
 */
export function resolveCardVariant(tier: CardTier | string): CardDesignVariant {
  switch (tier) {
    case "walk_forest":
    case "walk_premium":
      return "walk_forest";
    case "walk_obsidian":
    case "walk_black":
      return "walk_obsidian";
    case "walk_emerald":
    case "walk_dark":
      return "walk_emerald";
    case "walk_pearl":
    case "walk_plus":
      return "walk_pearl";
    case "walk_pulse":
      return "walk_pulse";
    default:
      return "walk_forest";
  }
}

export function getCardVariantSpec(tier: CardTier | string): WalkCardVariantSpec {
  return WALK_CARD_VARIANTS[resolveCardVariant(tier)];
}

export const CARD_MATERIAL_META: Record<
  CardMaterial,
  { label: string; roughnessLabel: string; sheenOpacity: number }
> = {
  polymer: {
    label: "Polímero / Plástico",
    roughnessLabel: "Acabamento liso contemporâneo",
    sheenOpacity: 0.72,
  },
  brushed_metal: {
    label: "Aço inoxidável (Metal)",
    roughnessLabel: "Grão linear metálico fino",
    sheenOpacity: 0.95,
  },
  matte_titanium: {
    label: "Titânio mate",
    roughnessLabel: "Microtextura mineral discreta",
    sheenOpacity: 0.64,
  },
  carbon: {
    label: "Carbono técnico",
    roughnessLabel: "Trama geométrica de precisão",
    sheenOpacity: 0.82,
  },
  platinum_plated: {
    label: "Revestido a Platina (Ultra)",
    roughnessLabel: "Brilho especular platinado de alta precisão",
    sheenOpacity: 1,
  },
};

export const CARD_ACCENT_HEX: Record<CardAccent, string> = {
  emerald: "#008542",
  forest: "#003328",
  silver: "#CBD5E1",
  obsidian: "#525855",
};
