import type { WalkChipFinish } from "./design-tokens";
import type {
  CardAccent,
  CardColorPreset,
  CardCustomIcon,
  CardDesignVariant,
  CardFunction,
  CardKind,
  CardMaterial,
  CardNetwork,
  CardPlanTier,
  CardStudioPattern,
  CardStudioTextColor,
} from "./types";

/* -------------------------------------------------------------------------- */
/* 1. Card Formats (Physical / Virtual / Disposable Virtual)                  */
/* -------------------------------------------------------------------------- */

export interface CardFormatSpec {
  id: CardKind;
  name: string;
  shortLabel: string;
  tagline: string;
  description: string;
  highlights: string[];
}

export const CARD_FORMAT_SPECS: Record<CardKind, CardFormatSpec> = {
  physical: {
    id: "physical",
    name: "Cartão Físico",
    shortLabel: "Físico",
    tagline: "Lojas, ATM e online · Plástico, Aço Inoxidável ou Platina",
    description:
      "Enviado para a tua morada e utilizável em lojas físicas, terminais contactless, ATM e compras online. O material (polímero, aço inoxidável Metal ou revestido a platina Ultra) acompanha o plano escolhido.",
    highlights: [
      "Utilização em lojas, contactless (NFC), ATM e online",
      "Materiais: Polímero, Metal (aço inoxidável) ou Platina (Ultra)",
      "Personalização com cor, nome, ícone ou imagem completa",
    ],
  },
  virtual: {
    id: "virtual",
    name: "Cartão Virtual",
    shortLabel: "Virtual",
    tagline: "Emissão imediata na app · Online & Carteiras Digitais",
    description:
      "Criado instantaneamente na aplicação para compras online, subscrições recorrentes e preparação para carteiras digitais como Apple Pay e Google Pay (sujeito a programa emissor).",
    highlights: [
      "Disponível imediatamente sem aguardar entrega física",
      "Ideal para subscrições, viagens e compras online",
      "Limites independentes e congelamento instantâneo",
    ],
  },
  disposable: {
    id: "disposable",
    name: "Virtual Descartável",
    shortLabel: "Descartável",
    tagline: "Dados regeneram-se automaticamente após cada compra",
    description:
      "Máxima proteção em compras pontuais na internet: os dados do cartão (últimos dígitos e validade conceptual) regeneram-se automaticamente após cada utilização ou sempre que solicitares na app.",
    highlights: [
      "Auto-regeneração de dígitos e validade após utilização",
      "Reduz exposição em sites novos ou compras únicas",
      "Disponível gratuitamente em todos os planos WALK",
    ],
  },
};

export const CARD_FORMAT_LIST: CardFormatSpec[] = [
  CARD_FORMAT_SPECS.physical,
  CARD_FORMAT_SPECS.virtual,
  CARD_FORMAT_SPECS.disposable,
];

/* -------------------------------------------------------------------------- */
/* 2. Card Networks (Visa / Mastercard) & Card Function (Debit / Credit)      */
/* -------------------------------------------------------------------------- */

export const CARD_NETWORK_SPECS: Record<
  CardNetwork,
  { id: CardNetwork; name: string; tagline: string }
> = {
  visa: {
    id: "visa",
    name: "Visa",
    tagline: "Aceitação global em mais de 200 países e territórios",
  },
  mastercard: {
    id: "mastercard",
    name: "Mastercard",
    tagline: "Rede internacional com foco em pagamentos contactless e viagens",
  },
};

export const CARD_FUNCTION_SPECS: Record<
  CardFunction,
  { id: CardFunction; label: string; badge: string; description: string }
> = {
  debit: {
    id: "debit",
    label: "Débito",
    badge: "DÉBITO",
    description:
      "Debita diretamente o saldo disponível da conta WALK associada, sem endividamento.",
  },
  credit: {
    id: "credit",
    label: "Crédito",
    badge: "CRÉDITO",
    description:
      "Modalidade conceptual de crédito com teto mensal configurável em ambiente de demonstração (sem concessão de crédito real).",
  },
};

/* -------------------------------------------------------------------------- */
/* 3. Color Palette Studio (Cartão Clássico + Plus/Premium/Metal/Ultra/Ed.)   */
/* -------------------------------------------------------------------------- */

export interface CardColorPresetSpec {
  id: CardColorPreset;
  name: string;
  family: "classic" | "plus_premium" | "metal" | "ultra" | "special";
  familyLabel: string;
  allowedPlans: CardPlanTier[];
  defaultVariant: CardDesignVariant;
  defaultMaterial: CardMaterial;
  defaultAccent: CardAccent;
  chipFinish: WalkChipFinish;
  isLightSurface: boolean;
  surfaceGradient: string;
  backGradient: string;
  borderColor: string;
  edgeCoreColor: string;
  topHighlightColor: string;
  specularColor: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  swatchHex: string;
}

export const CARD_COLOR_PRESETS: Record<CardColorPreset, CardColorPresetSpec> = {
  // --- CARTÃO CLÁSSICO (alteração de cores livre em qualquer plano!) ---
  classic_forest: {
    id: "classic_forest",
    name: "Clássico Floresta",
    family: "classic",
    familyLabel: "Cartão Clássico",
    allowedPlans: ["standard", "plus", "premium", "metal", "ultra", "special_edition"],
    defaultVariant: "walk_forest",
    defaultMaterial: "polymer",
    defaultAccent: "emerald",
    chipFinish: "satin-gold",
    isLightSurface: false,
    surfaceGradient: "linear-gradient(138deg, #044637 0%, #003328 48%, #021E17 100%)",
    backGradient: "linear-gradient(142deg, #03392D 0%, #00271E 54%, #021712 100%)",
    borderColor: "rgba(116, 214, 165, 0.24)",
    edgeCoreColor: "#005E37",
    topHighlightColor: "rgba(0, 180, 96, 0.72)",
    specularColor: "rgba(124, 240, 178, 0.16)",
    textPrimary: "#FFFFFF",
    textSecondary: "rgba(236, 248, 242, 0.8)",
    textMuted: "rgba(205, 232, 218, 0.58)",
    swatchHex: "#003328",
  },
  classic_emerald: {
    id: "classic_emerald",
    name: "Clássico Verde WALK",
    family: "classic",
    familyLabel: "Cartão Clássico",
    allowedPlans: ["standard", "plus", "premium", "metal", "ultra", "special_edition"],
    defaultVariant: "walk_emerald",
    defaultMaterial: "polymer",
    defaultAccent: "emerald",
    chipFinish: "brushed-silver",
    isLightSurface: false,
    surfaceGradient: "linear-gradient(132deg, #009B4D 0%, #008542 42%, #003328 100%)",
    backGradient: "linear-gradient(138deg, #007E3E 0%, #004A30 56%, #00281F 100%)",
    borderColor: "rgba(167, 245, 200, 0.34)",
    edgeCoreColor: "#14B85B",
    topHighlightColor: "rgba(167, 255, 204, 0.8)",
    specularColor: "rgba(210, 255, 228, 0.2)",
    textPrimary: "#FFFFFF",
    textSecondary: "rgba(242, 255, 247, 0.86)",
    textMuted: "rgba(220, 248, 232, 0.66)",
    swatchHex: "#008542",
  },
  classic_obsidian: {
    id: "classic_obsidian",
    name: "Clássico Preto",
    family: "classic",
    familyLabel: "Cartão Clássico",
    allowedPlans: ["standard", "plus", "premium", "metal", "ultra", "special_edition"],
    defaultVariant: "walk_obsidian",
    defaultMaterial: "polymer",
    defaultAccent: "obsidian",
    chipFinish: "titanium-dark",
    isLightSurface: false,
    surfaceGradient: "linear-gradient(135deg, #212423 0%, #0F0F0F 52%, #070808 100%)",
    backGradient: "linear-gradient(142deg, #181A19 0%, #0C0D0D 55%, #050606 100%)",
    borderColor: "rgba(255, 255, 255, 0.14)",
    edgeCoreColor: "#29332D",
    topHighlightColor: "rgba(216, 226, 220, 0.45)",
    specularColor: "rgba(255, 255, 255, 0.12)",
    textPrimary: "#FFFFFF",
    textSecondary: "rgba(235, 238, 236, 0.78)",
    textMuted: "rgba(195, 203, 198, 0.54)",
    swatchHex: "#0F0F0F",
  },
  classic_pearl: {
    id: "classic_pearl",
    name: "Clássico Pérola",
    family: "classic",
    familyLabel: "Cartão Clássico",
    allowedPlans: ["standard", "plus", "premium", "metal", "ultra", "special_edition"],
    defaultVariant: "walk_pearl",
    defaultMaterial: "polymer",
    defaultAccent: "silver",
    chipFinish: "brushed-silver",
    isLightSurface: true,
    surfaceGradient: "linear-gradient(136deg, #FFFFFF 0%, #F4F7F5 54%, #E6EFEA 100%)",
    backGradient: "linear-gradient(140deg, #F7FAF8 0%, #EDF3EF 56%, #E2EBE6 100%)",
    borderColor: "rgba(0, 51, 40, 0.16)",
    edgeCoreColor: "#B7C9BF",
    topHighlightColor: "rgba(255, 255, 255, 0.95)",
    specularColor: "rgba(255, 255, 255, 0.68)",
    textPrimary: "#0F0F0F",
    textSecondary: "#244337",
    textMuted: "#556860",
    swatchHex: "#EEF4F0",
  },
  classic_ocean: {
    id: "classic_ocean",
    name: "Clássico Azul Atlântico",
    family: "classic",
    familyLabel: "Cartão Clássico",
    allowedPlans: ["standard", "plus", "premium", "metal", "ultra", "special_edition"],
    defaultVariant: "walk_emerald",
    defaultMaterial: "polymer",
    defaultAccent: "silver",
    chipFinish: "brushed-silver",
    isLightSurface: false,
    surfaceGradient: "linear-gradient(136deg, #16599A 0%, #0D3C6E 52%, #07203D 100%)",
    backGradient: "linear-gradient(140deg, #12487D 0%, #0A2E55 56%, #05182F 100%)",
    borderColor: "rgba(150, 206, 255, 0.28)",
    edgeCoreColor: "#144C84",
    topHighlightColor: "rgba(170, 218, 255, 0.68)",
    specularColor: "rgba(180, 224, 255, 0.18)",
    textPrimary: "#FFFFFF",
    textSecondary: "rgba(232, 244, 255, 0.84)",
    textMuted: "rgba(195, 220, 245, 0.62)",
    swatchHex: "#0D3C6E",
  },
  classic_crimson: {
    id: "classic_crimson",
    name: "Clássico Bordô",
    family: "classic",
    familyLabel: "Cartão Clássico",
    allowedPlans: ["standard", "plus", "premium", "metal", "ultra", "special_edition"],
    defaultVariant: "walk_forest",
    defaultMaterial: "polymer",
    defaultAccent: "silver",
    chipFinish: "satin-gold",
    isLightSurface: false,
    surfaceGradient: "linear-gradient(136deg, #8A2140 0%, #5C142A 52%, #310815 100%)",
    backGradient: "linear-gradient(140deg, #6E1A33 0%, #480E20 56%, #260610 100%)",
    borderColor: "rgba(255, 175, 198, 0.26)",
    edgeCoreColor: "#6B1730",
    topHighlightColor: "rgba(255, 190, 210, 0.56)",
    specularColor: "rgba(255, 195, 214, 0.16)",
    textPrimary: "#FFFFFF",
    textSecondary: "rgba(255, 236, 242, 0.84)",
    textMuted: "rgba(242, 205, 216, 0.62)",
    swatchHex: "#6E1A33",
  },

  // --- PLUS & PREMIUM (Portugal: Verde Sálvia, Cinzento Ardósia, Azul Meia-Noite, Rosa Quartzo) ---
  sage_green: {
    id: "sage_green",
    name: "Verde Sálvia",
    family: "plus_premium",
    familyLabel: "Plus & Premium",
    allowedPlans: ["plus", "premium", "metal", "ultra", "special_edition"],
    defaultVariant: "walk_forest",
    defaultMaterial: "matte_titanium",
    defaultAccent: "silver",
    chipFinish: "brushed-silver",
    isLightSurface: false,
    surfaceGradient: "linear-gradient(136deg, #749680 0%, #4E6F5C 52%, #304A3B 100%)",
    backGradient: "linear-gradient(140deg, #62826E 0%, #415F4E 56%, #283E32 100%)",
    borderColor: "rgba(218, 240, 226, 0.34)",
    edgeCoreColor: "#4A6A57",
    topHighlightColor: "rgba(225, 246, 232, 0.72)",
    specularColor: "rgba(230, 250, 238, 0.2)",
    textPrimary: "#FFFFFF",
    textSecondary: "rgba(242, 250, 245, 0.86)",
    textMuted: "rgba(214, 234, 222, 0.68)",
    swatchHex: "#5B7E69",
  },
  slate_grey: {
    id: "slate_grey",
    name: "Cinzento Ardósia",
    family: "plus_premium",
    familyLabel: "Plus & Premium",
    allowedPlans: ["plus", "premium", "metal", "ultra", "special_edition"],
    defaultVariant: "walk_obsidian",
    defaultMaterial: "matte_titanium",
    defaultAccent: "silver",
    chipFinish: "brushed-silver",
    isLightSurface: false,
    surfaceGradient: "linear-gradient(136deg, #64717E 0%, #434E59 52%, #283038 100%)",
    backGradient: "linear-gradient(140deg, #525E69 0%, #374049 56%, #21272E 100%)",
    borderColor: "rgba(210, 224, 238, 0.26)",
    edgeCoreColor: "#3D4751",
    topHighlightColor: "rgba(215, 228, 240, 0.6)",
    specularColor: "rgba(225, 236, 248, 0.16)",
    textPrimary: "#FFFFFF",
    textSecondary: "rgba(236, 242, 248, 0.84)",
    textMuted: "rgba(198, 210, 222, 0.64)",
    swatchHex: "#4B5662",
  },
  midnight_blue: {
    id: "midnight_blue",
    name: "Azul Meia-Noite",
    family: "plus_premium",
    familyLabel: "Plus & Premium",
    allowedPlans: ["plus", "premium", "metal", "ultra", "special_edition"],
    defaultVariant: "walk_obsidian",
    defaultMaterial: "matte_titanium",
    defaultAccent: "silver",
    chipFinish: "satin-gold",
    isLightSurface: false,
    surfaceGradient: "linear-gradient(136deg, #213663 0%, #132140 52%, #091024 100%)",
    backGradient: "linear-gradient(140deg, #1A2B50 0%, #0F1A34 56%, #070C1B 100%)",
    borderColor: "rgba(164, 196, 255, 0.26)",
    edgeCoreColor: "#18284B",
    topHighlightColor: "rgba(182, 208, 255, 0.58)",
    specularColor: "rgba(186, 212, 255, 0.16)",
    textPrimary: "#FFFFFF",
    textSecondary: "rgba(232, 240, 255, 0.84)",
    textMuted: "rgba(185, 204, 238, 0.62)",
    swatchHex: "#15254A",
  },
  rose_quartz: {
    id: "rose_quartz",
    name: "Rosa Quartzo",
    family: "plus_premium",
    familyLabel: "Plus & Premium",
    allowedPlans: ["plus", "premium", "metal", "ultra", "special_edition"],
    defaultVariant: "walk_pearl",
    defaultMaterial: "matte_titanium",
    defaultAccent: "silver",
    chipFinish: "satin-gold",
    isLightSurface: true,
    surfaceGradient: "linear-gradient(136deg, #F8E5EA 0%, #E7C4CE 52%, #D4A4B2 100%)",
    backGradient: "linear-gradient(140deg, #F2D8DF 0%, #DFB5C1 56%, #C996A6 100%)",
    borderColor: "rgba(116, 56, 74, 0.22)",
    edgeCoreColor: "#C58F9F",
    topHighlightColor: "rgba(255, 255, 255, 0.88)",
    specularColor: "rgba(255, 255, 255, 0.52)",
    textPrimary: "#241118",
    textSecondary: "#4B2533",
    textMuted: "#6F3F50",
    swatchHex: "#DCAEB9",
  },

  // --- METAL (Aço Inoxidável: Preto, Ouro, Bronze, Prata) ---
  metal_black: {
    id: "metal_black",
    name: "Metal Preto",
    family: "metal",
    familyLabel: "Aço Inoxidável Metal",
    allowedPlans: ["metal", "ultra"],
    defaultVariant: "walk_obsidian",
    defaultMaterial: "brushed_metal",
    defaultAccent: "obsidian",
    chipFinish: "titanium-dark",
    isLightSurface: false,
    surfaceGradient: "linear-gradient(134deg, #2D3134 0%, #141618 46%, #060708 100%)",
    backGradient: "linear-gradient(140deg, #232628 0%, #101214 54%, #050607 100%)",
    borderColor: "rgba(255, 255, 255, 0.18)",
    edgeCoreColor: "#3A3F42",
    topHighlightColor: "rgba(235, 240, 244, 0.56)",
    specularColor: "rgba(255, 255, 255, 0.16)",
    textPrimary: "#FFFFFF",
    textSecondary: "rgba(238, 242, 245, 0.82)",
    textMuted: "rgba(186, 194, 200, 0.58)",
    swatchHex: "#181A1C",
  },
  metal_gold: {
    id: "metal_gold",
    name: "Metal Ouro",
    family: "metal",
    familyLabel: "Aço Inoxidável Metal",
    allowedPlans: ["metal", "ultra"],
    defaultVariant: "walk_forest",
    defaultMaterial: "brushed_metal",
    defaultAccent: "silver",
    chipFinish: "satin-gold",
    isLightSurface: true,
    surfaceGradient: "linear-gradient(132deg, #EFE0B4 0%, #CDAE66 48%, #9A7934 100%)",
    backGradient: "linear-gradient(138deg, #DFCA8F 0%, #B8964D 54%, #876829 100%)",
    borderColor: "rgba(92, 68, 20, 0.3)",
    edgeCoreColor: "#9A7934",
    topHighlightColor: "rgba(255, 249, 224, 0.88)",
    specularColor: "rgba(255, 248, 220, 0.45)",
    textPrimary: "#1D1506",
    textSecondary: "#3A2B0E",
    textMuted: "#5E471B",
    swatchHex: "#C5A358",
  },
  metal_bronze: {
    id: "metal_bronze",
    name: "Metal Bronze",
    family: "metal",
    familyLabel: "Aço Inoxidável Metal",
    allowedPlans: ["metal", "ultra"],
    defaultVariant: "walk_obsidian",
    defaultMaterial: "brushed_metal",
    defaultAccent: "silver",
    chipFinish: "satin-gold",
    isLightSurface: false,
    surfaceGradient: "linear-gradient(134deg, #C78962 0%, #8E5939 50%, #52301C 100%)",
    backGradient: "linear-gradient(140deg, #AD7451 0%, #77492E 54%, #422515 100%)",
    borderColor: "rgba(255, 222, 198, 0.32)",
    edgeCoreColor: "#7E4E31",
    topHighlightColor: "rgba(255, 226, 202, 0.72)",
    specularColor: "rgba(255, 226, 204, 0.24)",
    textPrimary: "#FFFFFF",
    textSecondary: "rgba(255, 242, 232, 0.86)",
    textMuted: "rgba(244, 214, 194, 0.66)",
    swatchHex: "#965E3D",
  },
  metal_silver: {
    id: "metal_silver",
    name: "Metal Prata",
    family: "metal",
    familyLabel: "Aço Inoxidável Metal",
    allowedPlans: ["metal", "ultra"],
    defaultVariant: "walk_pearl",
    defaultMaterial: "brushed_metal",
    defaultAccent: "silver",
    chipFinish: "brushed-silver",
    isLightSurface: true,
    surfaceGradient: "linear-gradient(132deg, #F2F5F7 0%, #CCD5DA 50%, #9BA8B0 100%)",
    backGradient: "linear-gradient(138deg, #E6ECEF 0%, #BCC7CD 54%, #8E9CA5 100%)",
    borderColor: "rgba(32, 46, 56, 0.24)",
    edgeCoreColor: "#8D9AA2",
    topHighlightColor: "rgba(255, 255, 255, 0.94)",
    specularColor: "rgba(255, 255, 255, 0.62)",
    textPrimary: "#0F161A",
    textSecondary: "#273740",
    textMuted: "#4D5F6A",
    swatchHex: "#C5D0D6",
  },

  // --- ULTRA (Revestido a Platina) ---
  ultra_platinum: {
    id: "ultra_platinum",
    name: "Platina Pura Ultra",
    family: "ultra",
    familyLabel: "Revestido a Platina",
    allowedPlans: ["ultra"],
    defaultVariant: "walk_pearl",
    defaultMaterial: "platinum_plated",
    defaultAccent: "silver",
    chipFinish: "brushed-silver",
    isLightSurface: true,
    surfaceGradient:
      "linear-gradient(128deg, #FFFFFF 0%, #E7EDF0 32%, #CFD9DF 62%, #F6F9FA 86%, #BCC8CF 100%)",
    backGradient:
      "linear-gradient(136deg, #F1F5F7 0%, #D9E2E7 50%, #BDC9D0 100%)",
    borderColor: "rgba(28, 42, 48, 0.26)",
    edgeCoreColor: "#9EACB5",
    topHighlightColor: "rgba(255, 255, 255, 1)",
    specularColor: "rgba(255, 255, 255, 0.78)",
    textPrimary: "#0A1014",
    textSecondary: "#1E3038",
    textMuted: "#475A64",
    swatchHex: "#E0E8EC",
  },
  ultra_obsidian_plat: {
    id: "ultra_obsidian_plat",
    name: "Platina Escura Ultra",
    family: "ultra",
    familyLabel: "Revestido a Platina",
    allowedPlans: ["ultra"],
    defaultVariant: "walk_obsidian",
    defaultMaterial: "platinum_plated",
    defaultAccent: "silver",
    chipFinish: "brushed-silver",
    isLightSurface: false,
    surfaceGradient:
      "linear-gradient(130deg, #3A4248 0%, #1A2024 38%, #0E1214 68%, #2E373D 100%)",
    backGradient:
      "linear-gradient(138deg, #2B3237 0%, #14181B 52%, #0A0D0F 100%)",
    borderColor: "rgba(218, 232, 240, 0.34)",
    edgeCoreColor: "#5A6770",
    topHighlightColor: "rgba(235, 244, 250, 0.82)",
    specularColor: "rgba(230, 244, 255, 0.24)",
    textPrimary: "#FFFFFF",
    textSecondary: "rgba(236, 244, 248, 0.86)",
    textMuted: "rgba(186, 202, 212, 0.64)",
    swatchHex: "#272F34",
  },

  // --- EDIÇÕES ESPECIAIS ---
  edition_pulse: {
    id: "edition_pulse",
    name: "WALK Pulse (Edição Limitada)",
    family: "special",
    familyLabel: "Edições Especiais",
    allowedPlans: ["special_edition", "ultra"],
    defaultVariant: "walk_pulse",
    defaultMaterial: "carbon",
    defaultAccent: "emerald",
    chipFinish: "dual-pulse",
    isLightSurface: false,
    surfaceGradient:
      "linear-gradient(134deg, #0D1612 0%, #0F0F0F 44%, #022B1E 78%, #004E30 100%)",
    backGradient:
      "linear-gradient(138deg, #0B120F 0%, #090A0A 52%, #02281C 100%)",
    borderColor: "rgba(25, 216, 63, 0.36)",
    edgeCoreColor: "#008542",
    topHighlightColor: "rgba(25, 216, 63, 0.8)",
    specularColor: "rgba(25, 216, 63, 0.18)",
    textPrimary: "#FFFFFF",
    textSecondary: "rgba(232, 248, 238, 0.84)",
    textMuted: "rgba(180, 216, 194, 0.62)",
    swatchHex: "#023D26",
  },
  lime_edition: {
    id: "lime_edition",
    name: "WALK Lime (Edição)",
    family: "special",
    familyLabel: "Edições Especiais",
    allowedPlans: ["special_edition"],
    defaultVariant: "walk_emerald",
    defaultMaterial: "polymer",
    defaultAccent: "emerald",
    chipFinish: "titanium-dark",
    isLightSurface: true,
    surfaceGradient:
      "linear-gradient(128deg, #DAFF52 0%, #B9FF00 38%, #9CEB00 72%, #74CC00 100%)",
    backGradient:
      "linear-gradient(132deg, #CDF62E 0%, #ADE900 54%, #78C800 100%)",
    borderColor: "rgba(255, 255, 255, 0.44)",
    edgeCoreColor: "#6EA800",
    topHighlightColor: "rgba(255, 255, 255, 0.72)",
    specularColor: "rgba(255, 255, 255, 0.50)",
    textPrimary: "#050505",
    textSecondary: "rgba(5, 5, 5, 0.72)",
    textMuted: "rgba(5, 5, 5, 0.55)",
    swatchHex: "#B9FF00",
  },
  edition_aurora: {
    id: "edition_aurora",
    name: "Aurora Global (Edição Especial)",
    family: "special",
    familyLabel: "Edições Especiais",
    allowedPlans: ["special_edition", "ultra"],
    defaultVariant: "walk_pulse",
    defaultMaterial: "carbon",
    defaultAccent: "emerald",
    chipFinish: "dual-pulse",
    isLightSurface: false,
    surfaceGradient:
      "linear-gradient(132deg, #092425 0%, #0F6A4A 46%, #1B2C68 84%, #0A1026 100%)",
    backGradient:
      "linear-gradient(138deg, #081C1D 0%, #0B4D37 52%, #131F4B 100%)",
    borderColor: "rgba(86, 241, 163, 0.38)",
    edgeCoreColor: "#0E6B53",
    topHighlightColor: "rgba(86, 241, 163, 0.8)",
    specularColor: "rgba(120, 250, 195, 0.2)",
    textPrimary: "#FFFFFF",
    textSecondary: "rgba(232, 252, 246, 0.86)",
    textMuted: "rgba(182, 224, 214, 0.66)",
    swatchHex: "#0E5C45",
  },
};

export const CARD_COLOR_PRESET_LIST: CardColorPresetSpec[] =
  Object.values(CARD_COLOR_PRESETS);

export function getCardColorPreset(
  preset?: CardColorPreset | string | null
): CardColorPresetSpec | null {
  if (!preset) return null;
  return (
    CARD_COLOR_PRESETS[preset as CardColorPreset] ?? null
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Account Plans & Card Pricing Catalog (Portugal Reference)               */
/* -------------------------------------------------------------------------- */

export interface CardPlanSpec {
  id: CardPlanTier;
  name: string;
  monthlyPriceEurMinor: number; // e.g., 399 = 3,99 €/mês
  billingLabel: string;
  issuancePhysicalEurMinor: number; // upfront demo payment for physical card
  issuanceVirtualEurMinor: number; // upfront demo payment for virtual card
  issuanceDisposableEurMinor: number; // upfront demo payment for disposable card
  customTextFeeEurMinor: number;
  customIconFeeEurMinor: number;
  customImageFeeEurMinor: number;
  defaultMaterial: CardMaterial;
  defaultColorPreset: CardColorPreset;
  materialSummary: string;
  tagline: string;
  highlights: string[];
  highlighted?: boolean;
}

export const CARD_PLAN_CATALOG: Record<CardPlanTier, CardPlanSpec> = {
  standard: {
    id: "standard",
    name: "Standard",
    monthlyPriceEurMinor: 0,
    billingLabel: "0 €/mês",
    issuancePhysicalEurMinor: 699, // 6,99 € envio físico standard
    issuanceVirtualEurMinor: 0,
    issuanceDisposableEurMinor: 0,
    customTextFeeEurMinor: 299, // +2,99 €
    customIconFeeEurMinor: 199, // +1,99 €
    customImageFeeEurMinor: 499, // +4,99 €
    defaultMaterial: "polymer",
    defaultColorPreset: "classic_forest",
    materialSummary: "Polímero / Plástico clássico",
    tagline: "Cartão clássico de débito com alteração livre das cores clássicas.",
    highlights: [
      "Cartão virtual e descartável gratuitos (0 €)",
      "Cartão físico clássico (6,99 € emissão e envio)",
      "Alteração de cores no Cartão Clássico incluída",
      "Personalização com nome, ícone ou imagem disponível por taxa única",
    ],
  },
  plus: {
    id: "plus",
    name: "Plus",
    monthlyPriceEurMinor: 399,
    billingLabel: "3,99 €/mês",
    issuancePhysicalEurMinor: 399,
    issuanceVirtualEurMinor: 399,
    issuanceDisposableEurMinor: 0,
    customTextFeeEurMinor: 0, // incluído!
    customIconFeeEurMinor: 149,
    customImageFeeEurMinor: 399,
    defaultMaterial: "polymer",
    defaultColorPreset: "sage_green",
    materialSummary: "Polímero acetinado de edição Plus",
    tagline: "Cores exclusivas do plano e gravação do teu nome incluída.",
    highlights: [
      "Paleta Clássica + Verde Sálvia, Cinzento Ardósia, Azul Meia-Noite e Rosa",
      "Gravação de nome / frase personalizada incluída (0 €)",
      "Envio de cartão físico Plus incluído na ativação",
      "Ícones (+1,49 €) e imagem completa no cartão (+3,99 €)",
    ],
  },
  premium: {
    id: "premium",
    name: "Premium",
    monthlyPriceEurMinor: 999,
    billingLabel: "9,99 €/mês",
    issuancePhysicalEurMinor: 999,
    issuanceVirtualEurMinor: 999,
    issuanceDisposableEurMinor: 0,
    customTextFeeEurMinor: 0,
    customIconFeeEurMinor: 0,
    customImageFeeEurMinor: 299,
    defaultMaterial: "matte_titanium",
    defaultColorPreset: "midnight_blue",
    materialSummary: "Acabamento Premium Mate",
    tagline: "Verde Sálvia, Cinzento Ardósia e Azul Meia-Noite com nome e ícone incluídos.",
    highlights: [
      "Cores Premium exclusivas: Verde Sálvia, Cinzento Ardósia e Azul Meia-Noite",
      "Nome gravado + ícone personalizado incluídos gratuitamente",
      "Imagem personalizada no cartão inteiro por apenas 2,99 €",
      "Limites configuráveis alargados para viagens",
    ],
    highlighted: true,
  },
  metal: {
    id: "metal",
    name: "Metal",
    monthlyPriceEurMinor: 1799,
    billingLabel: "17,99 €/mês",
    issuancePhysicalEurMinor: 1799,
    issuanceVirtualEurMinor: 1799,
    issuanceDisposableEurMinor: 0,
    customTextFeeEurMinor: 0,
    customIconFeeEurMinor: 0,
    customImageFeeEurMinor: 0, // tudo incluído!
    defaultMaterial: "brushed_metal",
    defaultColorPreset: "metal_black",
    materialSummary: "Aço inoxidável escovado (Metal)",
    tagline: "Cartão em aço inoxidável (Preto, Ouro, Bronze ou Prata) com personalização total incluída.",
    highlights: [
      "Aço inoxidável em Preto, Ouro, Bronze ou Prata",
      "Nome, ícone e imagem personalizada no cartão inteiro incluídos (0 €)",
      "Entrega prioritária conceptual e suporte dedicado",
      "Acesso a todas as paletas Clássica, Plus, Premium e Metal",
    ],
  },
  ultra: {
    id: "ultra",
    name: "Ultra",
    monthlyPriceEurMinor: 5500,
    billingLabel: "55,00 €/mês",
    issuancePhysicalEurMinor: 5500,
    issuanceVirtualEurMinor: 5500,
    issuanceDisposableEurMinor: 0,
    customTextFeeEurMinor: 0,
    customIconFeeEurMinor: 0,
    customImageFeeEurMinor: 0,
    defaultMaterial: "platinum_plated",
    defaultColorPreset: "ultra_platinum",
    materialSummary: "Revestido a Platina (Ultra)",
    tagline: "Cartão revestido a platina com personalização ilimitada e benefícios alargados de viagem.",
    highlights: [
      "Acabamento exclusivo Revestido a Platina (Pura ou Escura)",
      "Personalização total gratuita: todas as cores, nomes, ícones e fotos",
      "Acesso incluído a Edições Especiais (WALK Pulse & Aurora)",
      "Benefícios conceptuais alargados de viagem e estilo de vida",
    ],
  },
  special_edition: {
    id: "special_edition",
    name: "Edição Especial",
    monthlyPriceEurMinor: 0,
    billingLabel: "14,99 € único",
    issuancePhysicalEurMinor: 1499,
    issuanceVirtualEurMinor: 1499,
    issuanceDisposableEurMinor: 0,
    customTextFeeEurMinor: 0,
    customIconFeeEurMinor: 0,
    customImageFeeEurMinor: 0,
    defaultMaterial: "carbon",
    defaultColorPreset: "edition_pulse",
    materialSummary: "Carbono técnico comemorativo",
    tagline: "Cartões temáticos ou comemorativos disponibilizados pontualmente na app.",
    highlights: [
      "Pagamento único de 14,99 € (sem mensalidade obrigatória)",
      "Designs exclusivos WALK Pulse & Aurora Global",
      "Nome, ícone e imagem/arte personalizada incluídos",
      "Disponível em versão física ou virtual (Visa ou Mastercard)",
    ],
  },
};

export const CARD_PLAN_LIST: CardPlanSpec[] = [
  CARD_PLAN_CATALOG.standard,
  CARD_PLAN_CATALOG.plus,
  CARD_PLAN_CATALOG.premium,
  CARD_PLAN_CATALOG.metal,
  CARD_PLAN_CATALOG.ultra,
  CARD_PLAN_CATALOG.special_edition,
];

/* -------------------------------------------------------------------------- */
/* 5. Custom Engraved Icons & Built-In Full-Card Art Gallery                  */
/* -------------------------------------------------------------------------- */

export const CARD_CUSTOM_ICONS: Array<{
  id: CardCustomIcon;
  label: string;
  category: "brand" | "travel" | "minimal";
}> = [
  { id: "walk", label: "Emblema WALK", category: "brand" },
  { id: "star", label: "Estrela", category: "minimal" },
  { id: "plane", label: "Viagem", category: "travel" },
  { id: "bolt", label: "Raio", category: "minimal" },
  { id: "crown", label: "Coroa", category: "brand" },
  { id: "compass", label: "Bússola", category: "travel" },
  { id: "mountain", label: "Montanha", category: "travel" },
  { id: "flame", label: "Chama", category: "minimal" },
  { id: "diamond", label: "Diamante", category: "brand" },
  { id: "globe", label: "Globo", category: "travel" },
  { id: "shield", label: "Escudo", category: "brand" },
  { id: "music", label: "Música", category: "minimal" },
  { id: "coffee", label: "Café", category: "minimal" },
  { id: "heart", label: "Coração", category: "minimal" },
  { id: "leaf", label: "Folha", category: "brand" },
  { id: "sparkles", label: "Brilho", category: "minimal" },
  { id: "briefcase", label: "Trabalho", category: "minimal" },
  { id: "camera", label: "Câmara", category: "travel" },
  { id: "gamepad", label: "Gaming", category: "minimal" },
  { id: "home", label: "Casa", category: "minimal" },
];

export const CARD_STUDIO_PATTERNS: Array<{
  id: CardStudioPattern;
  label: string;
  description: string;
}> = [
  {
    id: "none",
    label: "Liso minimalista",
    description: "Superfície limpa sem padrão adicional.",
  },
  {
    id: "walk_lines",
    label: "Linhas WALK",
    description: "Traços arquitetónicos finos em perspetiva.",
  },
  {
    id: "radial_glow",
    label: "Luz Radial",
    description: "Aura luminosa subtil no quadrante superior.",
  },
  {
    id: "geometric_grid",
    label: "Grelha Precisão",
    description: "Micro-grelha geométrica fintech contemporânea.",
  },
  {
    id: "diagonal_sheen",
    label: "Reflexo Diagonal",
    description: "Faixa acetinada metálica de canto a canto.",
  },
  {
    id: "topographic",
    label: "Curvas Topográficas",
    description: "Contornos orgânicos de inspiração cartográfica.",
  },
];

export const CARD_STUDIO_TEXT_COLORS: Array<{
  id: CardStudioTextColor;
  label: string;
  swatchHex: string;
}> = [
  { id: "auto", label: "Automático", swatchHex: "conic-gradient(#FFFFFF 0deg 180deg, #0F172A 180deg 360deg)" },
  { id: "#FFFFFF", label: "Branco Puro", swatchHex: "#FFFFFF" },
  { id: "#19D83F", label: "Verde WALK", swatchHex: "#19D83F" },
  { id: "#003328", label: "Verde Floresta", swatchHex: "#003328" },
  { id: "#E2E8F0", label: "Prata Suave", swatchHex: "#E2E8F0" },
  { id: "#FDE047", label: "Ouro Champanhe", swatchHex: "#FDE047" },
  { id: "#0F172A", label: "Obsidiana", swatchHex: "#0F172A" },
];

export const CARD_ART_GALLERY: Array<{
  id: string;
  label: string;
  previewGradient: string;
}> = [
  {
    id: "art:emerald_silk",
    label: "Seda Esmeralda",
    previewGradient:
      "radial-gradient(circle at 20% 20%, #56F1A3 0%, #008542 42%, #00231B 100%)",
  },
  {
    id: "art:lisbon_lines",
    label: "Azulejo Lisboa",
    previewGradient:
      "linear-gradient(135deg, #1E3A8A 0%, #0E7490 50%, #0F172A 100%)",
  },
  {
    id: "art:obsidian_gold",
    label: "Ouro & Obsidiana",
    previewGradient:
      "linear-gradient(135deg, #111111 0%, #3E2F12 52%, #D4AF37 100%)",
  },
  {
    id: "art:aurora_mesh",
    label: "Aurora Boreal",
    previewGradient:
      "linear-gradient(135deg, #0B1120 0%, #065F46 48%, #4338CA 100%)",
  },
  {
    id: "art:botanical_leaf",
    label: "Botânica Tropical",
    previewGradient:
      "linear-gradient(135deg, #064E3B 0%, #10B981 52%, #022C22 100%)",
  },
];

/* -------------------------------------------------------------------------- */
/* 6. Deterministic Pricing Engine (Shared Client & Server)                   */
/* -------------------------------------------------------------------------- */

export interface CardPricingBreakdown {
  planBaseFeeMinor: number;
  customizationFeeMinor: number;
  shippingFeeMinor: number;
  totalFeeEurMinor: number;
  items: Array<{ label: string; amountEurMinor: number }>;
}

export function calculateCardIssuancePricing(params: {
  planTier: CardPlanTier;
  kind: CardKind;
  customText?: string | null;
  customIcon?: CardCustomIcon | null;
  customImageData?: string | null;
}): CardPricingBreakdown {
  const plan = CARD_PLAN_CATALOG[params.planTier] ?? CARD_PLAN_CATALOG.standard;

  const planBaseFeeMinor =
    params.kind === "physical"
      ? plan.issuancePhysicalEurMinor
      : params.kind === "disposable"
        ? plan.issuanceDisposableEurMinor
        : plan.issuanceVirtualEurMinor;

  const items: Array<{ label: string; amountEurMinor: number }> = [];

  if (params.kind === "disposable") {
    items.push({
      label: `Cartão Virtual Descartável (${plan.name})`,
      amountEurMinor: planBaseFeeMinor,
    });
  } else if (params.kind === "physical") {
    items.push({
      label:
        plan.id === "standard"
          ? "Cartão Físico Clássico + Envio Standard"
          : plan.id === "special_edition"
            ? "Cartão Físico Edição Especial"
            : `Plano ${plan.name} + Cartão Físico (${plan.materialSummary})`,
      amountEurMinor: planBaseFeeMinor,
    });
  } else {
    items.push({
      label:
        plan.id === "standard"
          ? "Cartão Virtual Standard"
          : `Plano ${plan.name} · Cartão Virtual`,
      amountEurMinor: planBaseFeeMinor,
    });
  }

  let customizationFeeMinor = 0;
  const hasText = Boolean(params.customText && params.customText.trim().length > 0);
  const hasIcon = Boolean(params.customIcon);
  const hasImage = Boolean(params.customImageData && params.customImageData.trim().length > 0);

  if (hasText) {
    customizationFeeMinor += plan.customTextFeeEurMinor;
    items.push({
      label: "Gravação de nome / texto personalizado",
      amountEurMinor: plan.customTextFeeEurMinor,
    });
  }
  if (hasIcon) {
    customizationFeeMinor += plan.customIconFeeEurMinor;
    items.push({
      label: "Gravação de ícone personalizado",
      amountEurMinor: plan.customIconFeeEurMinor,
    });
  }
  if (hasImage) {
    customizationFeeMinor += plan.customImageFeeEurMinor;
    items.push({
      label: "Imagem / arte personalizada no cartão inteiro",
      amountEurMinor: plan.customImageFeeEurMinor,
    });
  }

  return {
    planBaseFeeMinor,
    customizationFeeMinor,
    shippingFeeMinor: 0,
    totalFeeEurMinor: planBaseFeeMinor + customizationFeeMinor,
    items,
  };
}

/**
 * Computes the incremental fee when upgrading an existing card's plan or adding
 * paid personalization (text, icon, full-card image) that wasn't already present.
 */
export function calculateCardCustomizationUpdatePricing(params: {
  currentPlanTier: CardPlanTier;
  nextPlanTier: CardPlanTier;
  hadText: boolean;
  hasText: boolean;
  hadIcon: boolean;
  hasIcon: boolean;
  hadImage: boolean;
  hasImage: boolean;
}): CardPricingBreakdown {
  const currentPlan =
    CARD_PLAN_CATALOG[params.currentPlanTier] ?? CARD_PLAN_CATALOG.standard;
  const nextPlan =
    CARD_PLAN_CATALOG[params.nextPlanTier] ?? CARD_PLAN_CATALOG.standard;

  const items: Array<{ label: string; amountEurMinor: number }> = [];
  let planBaseFeeMinor = 0;

  if (params.nextPlanTier !== params.currentPlanTier) {
    const delta = Math.max(
      0,
      nextPlan.issuancePhysicalEurMinor - currentPlan.issuancePhysicalEurMinor
    );
    // Switching to special_edition from a lower tier charges its difference or flat 14,99 if standard
    planBaseFeeMinor =
      params.nextPlanTier === "special_edition" && params.currentPlanTier === "standard"
        ? nextPlan.issuancePhysicalEurMinor
        : delta;
    if (planBaseFeeMinor > 0) {
      items.push({
        label: `Upgrade para plano ${nextPlan.name}`,
        amountEurMinor: planBaseFeeMinor,
      });
    }
  }

  let customizationFeeMinor = 0;
  if (params.hasText && !params.hadText && nextPlan.customTextFeeEurMinor > 0) {
    customizationFeeMinor += nextPlan.customTextFeeEurMinor;
    items.push({
      label: "Adicionar nome / texto personalizado",
      amountEurMinor: nextPlan.customTextFeeEurMinor,
    });
  }
  if (params.hasIcon && !params.hadIcon && nextPlan.customIconFeeEurMinor > 0) {
    customizationFeeMinor += nextPlan.customIconFeeEurMinor;
    items.push({
      label: "Adicionar ícone gravado",
      amountEurMinor: nextPlan.customIconFeeEurMinor,
    });
  }
  if (params.hasImage && !params.hadImage && nextPlan.customImageFeeEurMinor > 0) {
    customizationFeeMinor += nextPlan.customImageFeeEurMinor;
    items.push({
      label: "Adicionar imagem personalizada no cartão inteiro",
      amountEurMinor: nextPlan.customImageFeeEurMinor,
    });
  }

  return {
    planBaseFeeMinor,
    customizationFeeMinor,
    shippingFeeMinor: 0,
    totalFeeEurMinor: planBaseFeeMinor + customizationFeeMinor,
    items,
  };
}
