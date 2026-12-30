export const WALK_WELCOME_PALETTE = {
  background: "#050807",
  darkGreen: "#075B3C",
  primaryGreen: "#087A4B",
  limeAccent: "#B9FF00",
  white: "#FFFFFF",
  mutedInk: "#A8B5AF",
  border: "rgba(255, 255, 255, 0.14)",
} as const;

export type WelcomeStageVisualKey = "card" | "globe" | "shield";

export interface WelcomeStage {
  readonly id: string;
  readonly stepNumber: 1 | 2 | 3;
  readonly stepCode: "01" | "02" | "03";
  readonly label: string;
  readonly titlePrefix: string;
  readonly titleHighlight: string;
  readonly title: string;
  readonly description: string;
  readonly visualKey: WelcomeStageVisualKey;
  readonly imageSrc: string;
  readonly imageAlt: string;
  readonly imageWidth: number;
  readonly imageHeight: number;
}

export const WELCOME_STAGES: readonly [
  WelcomeStage,
  WelcomeStage,
  WelcomeStage,
] = [
  {
    id: "carteira-inteligente",
    stepNumber: 1,
    stepCode: "01",
    label: "Carteira digital WALK",
    titlePrefix: "A sua carteira digital, mais ",
    titleHighlight: "inteligente.",
    title: "A sua carteira digital, mais inteligente.",
    description:
      "Pague, transfira, receba e controle o seu dinheiro num só lugar.",
    visualKey: "card",
    imageSrc: "/images/onboarding/stage-1-wallet.png",
    imageAlt:
      "Cartão digital metálico preto WALK com detalhes verdes luminosos e moedas flutuantes",
    imageWidth: 960,
    imageHeight: 768,
  },
  {
    id: "dinheiro-sem-fronteiras",
    stepNumber: 2,
    stepCode: "02",
    label: "Multimoeda num só lugar",
    titlePrefix: "O teu dinheiro. ",
    titleHighlight: "O teu mundo.",
    title: "O teu dinheiro. O teu mundo.",
    description:
      "Acompanha saldos em EUR, USD, GBP e MZN e gere os teus movimentos com transparência.",
    visualKey: "globe",
    imageSrc: "/images/onboarding/stage-2-multicurrency.png",
    imageAlt:
      "Globo metálico 3D escuro com anéis orbitais em verde WALK e moedas EUR, USD, GBP e MZN",
    imageWidth: 960,
    imageHeight: 768,
  },
  {
    id: "seguranca-em-cada-passo",
    stepNumber: 3,
    stepCode: "03",
    label: "Acesso seguro",
    titlePrefix: "Controlo que ",
    titleHighlight: "te acompanha.",
    title: "Controlo que te acompanha.",
    description:
      "Protege o acesso com PIN de 4 dígitos, biometria suportada e gestão de sessões no servidor.",
    visualKey: "shield",
    imageSrc: "/images/onboarding/stage-3-shield-v2.png",
    imageAlt:
      "Escudo metálico 3D escuro com visto luminoso verde simbolizando segurança WALK",
    imageWidth: 960,
    imageHeight: 768,
  },
] as const;

export const WELCOME_TOTAL_STAGES = WELCOME_STAGES.length;

export function clampWelcomeStep(
  index: number,
  total = WELCOME_TOTAL_STAGES
): number {
  if (!Number.isFinite(index)) return 0;
  return Math.max(0, Math.min(total - 1, Math.trunc(index)));
}

export function computeNextWelcomeStep(
  currentIndex: number,
  targetIndex: number,
  total = WELCOME_TOTAL_STAGES
): { nextIndex: number; direction: 1 | -1 } | null {
  const safeCurrent = clampWelcomeStep(currentIndex, total);
  const safeTarget = clampWelcomeStep(targetIndex, total);
  if (safeTarget === safeCurrent) return null;
  return {
    nextIndex: safeTarget,
    direction: safeTarget > safeCurrent ? 1 : -1,
  };
}

export function resolveWelcomeKeyboardStep(
  key: string,
  currentIndex: number,
  total = WELCOME_TOTAL_STAGES
): number | null {
  switch (key) {
    case "ArrowRight":
      return currentIndex < total - 1 ? currentIndex + 1 : null;
    case "ArrowLeft":
      return currentIndex > 0 ? currentIndex - 1 : null;
    case "Home":
      return currentIndex !== 0 ? 0 : null;
    case "End":
      return currentIndex !== total - 1 ? total - 1 : null;
    default:
      return null;
  }
}

export function getWelcomeStageAnnouncement(stageIndex: number): string {
  const stage = WELCOME_STAGES[clampWelcomeStep(stageIndex)];
  return `Etapa ${stage.stepNumber} de ${WELCOME_TOTAL_STAGES}: ${stage.label}. ${stage.title} ${stage.description}`;
}
