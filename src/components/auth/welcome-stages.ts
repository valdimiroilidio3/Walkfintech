export const WALK_WELCOME_PALETTE = {
  background: "#F7F8F7",
  ink: "#141716",
  mutedInk: "#48524D",
  green: "#008542",
  greenHover: "#006E36",
  greenPressed: "#005A2C",
  luminousGreen: "#21F58A",
  deepForest: "#003328",
  border: "#DCE2DF",
} as const;

export type WelcomeStageVisualKey = "globe" | "card" | "shield";

export interface WelcomeStage {
  readonly id: string;
  readonly stepNumber: 1 | 2 | 3;
  readonly stepCode: "01" | "02" | "03";
  readonly label: string;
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
    id: "dinheiro-sem-fronteiras",
    stepNumber: 1,
    stepCode: "01",
    label: "Dinheiro sem fronteiras",
    title: "O teu dinheiro. O teu mundo.",
    description:
      "Descobre uma forma mais simples de gerir o teu dinheiro e acompanhar as tuas moedas num só lugar.",
    visualKey: "globe",
    imageSrc: "/images/onboarding/stage-1-globe.webp",
    imageAlt:
      "Globo metálico 3D em grafite escuro com ligações luminosas em verde WALK e moedas discretas em órbita",
    imageWidth: 960,
    imageHeight: 768,
  },
  {
    id: "envia-converte-vive",
    stepNumber: 2,
    stepCode: "02",
    label: "Envia. Converte. Vive.",
    title: "O mundo financeiro, nas tuas mãos.",
    description:
      "Explora a experiência WALK para gerir cartões e acompanhar as tuas operações.",
    visualKey: "card",
    imageSrc: "/images/onboarding/stage-2-card.webp",
    imageAlt:
      "Cartão metálico preto mate WALK com detalhes em verde luminoso e moedas flutuantes em ambiente editorial claro",
    imageWidth: 960,
    imageHeight: 768,
  },
  {
    id: "seguranca-em-cada-passo",
    stepNumber: 3,
    stepCode: "03",
    label: "Segurança em cada passo",
    title: "Controlo que te acompanha.",
    description:
      "Consulta a tua atividade e gere as definições de segurança disponíveis na tua conta.",
    visualKey: "shield",
    imageSrc: "/images/onboarding/stage-3-shield.webp",
    imageAlt:
      "Escudo metálico 3D em titânio escuro com visto luminoso em verde WALK sobre superfície clara",
    imageWidth: 960,
    imageHeight: 768,
  },
] as const;

export const WELCOME_TOTAL_STAGES = WELCOME_STAGES.length;

export function clampWelcomeStep(index: number, total = WELCOME_TOTAL_STAGES): number {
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
