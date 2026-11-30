import {
  CARD_ART_GALLERY,
  CARD_COLOR_PRESETS,
  CARD_CUSTOM_ICONS,
  CARD_FUNCTION_SPECS,
  CARD_NETWORK_SPECS,
  CARD_PLAN_CATALOG,
  CARD_STUDIO_PATTERNS,
  getCardColorPreset,
} from "./card-catalog";
import type {
  CardColorPreset,
  CardCustomIconPosition,
  CardDesignStatus,
  CardRecord,
  CardStudioDesign,
  CardStudioIconLayer,
  CardStudioImageLayer,
  CardStudioPattern,
  CardStudioTextColor,
  CardStudioTextLayer,
  CardStudioWatermarkLayer,
} from "./types";

/* -------------------------------------------------------------------------- */
/* Constants & Normalized Safe Print Area (ISO/IEC 7810 ID-1 -> 1.586:1)      */
/* -------------------------------------------------------------------------- */

export const CARD_ASPECT_RATIO = 1.586;
export const CARD_TEXT_MAX_LENGTH = 24;
export const STUDIO_HISTORY_LIMIT = 50;

export interface NormalizedRect {
  id: string;
  label: string;
  x1: number; // % from left
  y1: number; // % from top
  x2: number; // % from left
  y2: number; // % from top
}

/**
 * Outer safe print margin in normalized percentage coordinates (0..100).
 * Keeps user-placed creative elements away from physical cut edges.
 */
export const CARD_SAFE_PRINT_AREA: NormalizedRect = {
  id: "safe_print",
  label: "Área segura de impressão",
  x1: 7,
  y1: 10,
  x2: 93,
  y2: 90,
};

/**
 * Functional zones that user-placed elements must not obscure
 * (EMV chip, WALK header mark, network logo).
 */
export const CARD_RESERVED_ZONES: NormalizedRect[] = [
  {
    id: "walk_brand",
    label: "Identidade WALK",
    x1: 4,
    y1: 5,
    x2: 42,
    y2: 24,
  },
  {
    id: "emv_chip",
    label: "Chip EMV",
    x1: 5,
    y1: 35,
    x2: 24,
    y2: 58,
  },
  {
    id: "network_mark",
    label: "Rede de pagamento",
    x1: 72,
    y1: 72,
    x2: 96,
    y2: 95,
  },
];

export const TEXT_SAFE_PRESETS: Array<{
  id: string;
  label: string;
  x: number;
  y: number;
  align: "left" | "center" | "right";
}> = [
  { id: "center_band", label: "Faixa central", x: 50, y: 64, align: "center" },
  { id: "left_band", label: "Esquerda", x: 30, y: 64, align: "left" },
  { id: "right_band", label: "Direita", x: 70, y: 64, align: "right" },
  { id: "upper_mid", label: "Topo centro", x: 60, y: 26, align: "center" },
];

export const DEFAULT_CARD_WATERMARK_LAYER: CardStudioWatermarkLayer = {
  visible: true,
  x: 50,
  y: 50,
  scale: 1,
  opacity: 100,
};

export const ICON_SAFE_PRESETS: Array<{
  id: string;
  label: string;
  x: number;
  y: number;
}> = [
  { id: "center_exact", label: "Centro exato", x: 50, y: 50 },
  { id: "top_right", label: "Superior direito", x: 80, y: 26 },
  { id: "mid_right", label: "Lateral direita", x: 82, y: 54 },
  { id: "lower_center", label: "Centro inferior", x: 54, y: 66 },
];

/* -------------------------------------------------------------------------- */
/* Security & Sanitization Helpers                                            */
/* -------------------------------------------------------------------------- */

const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/g;

/**
 * Rejects strings that resemble real 13-19 digit PAN numbers or explicit CVV patterns
 * so no sensitive financial credential can ever be stored in visual customization fields.
 */
export function containsSensitiveCardPattern(input: string): boolean {
  const digitsOnly = input.replace(/[\s\-•*]/g, "");
  if (/\d{13,19}/.test(digitsOnly)) return true;
  if (/\b(?:cvv|cvc|pin)\s*[:=#-]?\s*\d{3,4}\b/i.test(input)) return true;
  return false;
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function roundCoord(value: number): number {
  return Math.round(value * 10) / 10;
}

function overlapsRect(
  x: number,
  y: number,
  halfW: number,
  halfH: number,
  rect: NormalizedRect
): boolean {
  return (
    x + halfW > rect.x1 &&
    x - halfW < rect.x2 &&
    y + halfH > rect.y1 &&
    y - halfH < rect.y2
  );
}

export interface SafePlacementResult {
  x: number;
  y: number;
  clampedToSafeArea: boolean;
  avoidedZone: string | null;
}

/**
 * Clamps an element's center (x, y) inside the safe print area and smoothly pushes
 * it clear of critical reserved functional zones (EMV chip, WALK brand, network logo).
 */
export function clampToSafeStudioPosition(
  rawX: number,
  rawY: number,
  kind: "text" | "icon"
): SafePlacementResult {
  const halfW = kind === "text" ? 14 : 6.5;
  const halfH = kind === "text" ? 4.5 : 8;

  const minX = CARD_SAFE_PRINT_AREA.x1 + halfW;
  const maxX = CARD_SAFE_PRINT_AREA.x2 - halfW;
  const minY = CARD_SAFE_PRINT_AREA.y1 + halfH;
  const maxY = CARD_SAFE_PRINT_AREA.y2 - halfH;

  let x = clampNumber(rawX, minX, maxX);
  let y = clampNumber(rawY, minY, maxY);
  const clampedToSafeArea = x !== rawX || y !== rawY;
  let avoidedZone: string | null = null;

  for (const zone of CARD_RESERVED_ZONES) {
    if (!overlapsRect(x, y, halfW, halfH, zone)) continue;
    avoidedZone = zone.id;

    // Candidate exits just outside the reserved zone, clamped to safe area
    const candidates: Array<[number, number]> = [
      [clampNumber(zone.x2 + halfW + 1, minX, maxX), y],
      [clampNumber(zone.x1 - halfW - 1, minX, maxX), y],
      [x, clampNumber(zone.y2 + halfH + 1, minY, maxY)],
      [x, clampNumber(zone.y1 - halfH - 1, minY, maxY)],
    ];

    let best: [number, number] | null = null;
    let bestDist = Infinity;

    for (const [cx, cy] of candidates) {
      if (overlapsRect(cx, cy, halfW, halfH, zone)) continue;
      const dist = Math.hypot(cx - x, cy - y);
      if (dist < bestDist) {
        bestDist = dist;
        best = [cx, cy];
      }
    }

    if (best) {
      x = best[0];
      y = best[1];
    }
  }

  return {
    x: roundCoord(x),
    y: roundCoord(y),
    clampedToSafeArea,
    avoidedZone,
  };
}

export interface AlignmentSnapResult {
  x: number;
  y: number;
  verticalGuide: number | null;
  horizontalGuide: number | null;
}

const VERTICAL_SNAP_POINTS = [50];
const HORIZONTAL_SNAP_POINTS = [28, 50, 64];

export function snapWithAlignmentGuides(
  x: number,
  y: number,
  threshold = 2.2
): AlignmentSnapResult {
  let snappedX = x;
  let snappedY = y;
  let verticalGuide: number | null = null;
  let horizontalGuide: number | null = null;

  for (const vx of VERTICAL_SNAP_POINTS) {
    if (Math.abs(x - vx) <= threshold) {
      snappedX = vx;
      verticalGuide = vx;
      break;
    }
  }

  for (const hy of HORIZONTAL_SNAP_POINTS) {
    if (Math.abs(y - hy) <= threshold) {
      snappedY = hy;
      horizontalGuide = hy;
      break;
    }
  }

  return {
    x: roundCoord(snappedX),
    y: roundCoord(snappedY),
    verticalGuide,
    horizontalGuide,
  };
}

/* -------------------------------------------------------------------------- */
/* Legacy <-> Studio Conversion & Sanitization                                */
/* -------------------------------------------------------------------------- */

export function legacyIconPositionToCoords(
  pos?: CardCustomIconPosition
): { x: number; y: number } {
  switch (pos) {
    case "center":
      return { x: 50, y: 50 };
    case "bottom-left":
      return { x: 24, y: 65 };
    case "top-right":
    default:
      return { x: 80, y: 26 };
  }
}

export function deriveLegacyIconPosition(
  x: number,
  y: number
): CardCustomIconPosition {
  if (y >= 55 && x <= 42) return "bottom-left";
  if (x >= 38 && x <= 62) return "center";
  return "top-right";
}

const VALID_TEXT_COLORS = new Set<CardStudioTextColor>([
  "auto",
  "#FFFFFF",
  "#19D83F",
  "#003328",
  "#E2E8F0",
  "#FDE047",
  "#0F172A",
]);

const VALID_PATTERNS = new Set<CardStudioPattern>([
  "none",
  "walk_lines",
  "radial_glow",
  "geometric_grid",
  "diagonal_sheen",
  "topographic",
]);

export function sanitizeStudioTextLayer(
  layer: CardStudioTextLayer | null | undefined
): CardStudioTextLayer | null {
  if (!layer) return null;
  const cleaned = layer.content
    .replace(CONTROL_CHARS_RE, "")
    .trim()
    .slice(0, CARD_TEXT_MAX_LENGTH);
  if (!cleaned) return null;

  const placed = clampToSafeStudioPosition(layer.x, layer.y, "text");
  const size =
    layer.size === "sm" || layer.size === "md" || layer.size === "lg"
      ? layer.size
      : "md";
  const align =
    layer.align === "left" ||
    layer.align === "center" ||
    layer.align === "right"
      ? layer.align
      : "center";
  const color = VALID_TEXT_COLORS.has(layer.color) ? layer.color : "auto";

  return {
    content: cleaned,
    x: placed.x,
    y: placed.y,
    size,
    align,
    color,
  };
}

export function sanitizeStudioIconLayer(
  layer: CardStudioIconLayer | null | undefined
): CardStudioIconLayer | null {
  if (!layer || !layer.icon) return null;
  const placed = clampToSafeStudioPosition(layer.x, layer.y, "icon");
  const scale = roundCoord(clampNumber(layer.scale ?? 1, 0.65, 1.8));
  const color = VALID_TEXT_COLORS.has(layer.color) ? layer.color : "auto";
  return {
    icon: layer.icon,
    x: placed.x,
    y: placed.y,
    scale,
    color,
  };
}

export function sanitizeStudioImageLayer(
  layer: CardStudioImageLayer | null | undefined
): CardStudioImageLayer | null {
  if (!layer || !layer.imageData || !layer.imageData.trim()) return null;
  return {
    imageData: layer.imageData.trim(),
    opacity: Math.round(clampNumber(layer.opacity ?? 85, 25, 100)),
    scale: roundCoord(clampNumber(layer.scale ?? 1, 1, 2)),
    offsetX: Math.round(clampNumber(layer.offsetX ?? 0, -35, 35)),
    offsetY: Math.round(clampNumber(layer.offsetY ?? 0, -35, 35)),
  };
}

export function clampWatermarkPosition(
  rawX: number,
  rawY: number
): { x: number; y: number } {
  return {
    x: roundCoord(clampNumber(rawX, 16, 84)),
    y: roundCoord(clampNumber(rawY, 18, 82)),
  };
}

export function resolveWatermarkLayer(
  layer: CardStudioWatermarkLayer | null | undefined
): CardStudioWatermarkLayer {
  if (!layer) {
    return { ...DEFAULT_CARD_WATERMARK_LAYER };
  }
  const pos = clampWatermarkPosition(layer.x, layer.y);
  return {
    visible: layer.visible !== false,
    x: pos.x,
    y: pos.y,
    scale: roundCoord(clampNumber(layer.scale ?? 1, 0.55, 1.55)),
    opacity: Math.round(clampNumber(layer.opacity ?? 100, 20, 100)),
  };
}

export function sanitizeStudioWatermarkLayer(
  layer: CardStudioWatermarkLayer | null | undefined
): CardStudioWatermarkLayer | undefined {
  if (!layer) return undefined;
  const resolved = resolveWatermarkLayer(layer);
  if (
    resolved.visible === DEFAULT_CARD_WATERMARK_LAYER.visible &&
    resolved.x === DEFAULT_CARD_WATERMARK_LAYER.x &&
    resolved.y === DEFAULT_CARD_WATERMARK_LAYER.y &&
    resolved.scale === DEFAULT_CARD_WATERMARK_LAYER.scale &&
    resolved.opacity === DEFAULT_CARD_WATERMARK_LAYER.opacity
  ) {
    return undefined;
  }
  return resolved;
}

export function sanitizeStudioDesign(design: CardStudioDesign): CardStudioDesign {
  const preset =
    getCardColorPreset(design.colorPreset) ?? CARD_COLOR_PRESETS.classic_forest;
  const pattern = VALID_PATTERNS.has(design.pattern) ? design.pattern : "none";
  const watermarkLayer = sanitizeStudioWatermarkLayer(design.watermarkLayer);

  const sanitized: CardStudioDesign = {
    version: 1,
    colorPreset: preset.id,
    pattern,
    material: design.material || preset.defaultMaterial,
    planTier: design.planTier || "standard",
    network: design.network === "mastercard" ? "mastercard" : "visa",
    cardFunction: design.cardFunction === "credit" ? "credit" : "debit",
    textLayer: sanitizeStudioTextLayer(design.textLayer),
    iconLayer: sanitizeStudioIconLayer(design.iconLayer),
    imageLayer: sanitizeStudioImageLayer(design.imageLayer),
  };

  if (watermarkLayer) {
    sanitized.watermarkLayer = watermarkLayer;
  }

  return sanitized;
}

/**
 * Builds the canonical applied CardStudioDesign from a CardRecord
 * (supporting both native studioDesign JSON and legacy flat card columns).
 */
export function buildAppliedStudioDesignFromCard(
  card: CardRecord
): CardStudioDesign {
  if (card.studioDesign && card.studioDesign.version === 1) {
    return sanitizeStudioDesign(card.studioDesign);
  }

  const colorPreset: CardColorPreset = card.colorPreset ?? "classic_forest";
  const preset = getCardColorPreset(colorPreset) ?? CARD_COLOR_PRESETS.classic_forest;
  const iconCoords = legacyIconPositionToCoords(card.customIconPosition);

  return sanitizeStudioDesign({
    version: 1,
    colorPreset,
    pattern: "none",
    material: card.material || preset.defaultMaterial,
    planTier: card.planTier ?? "standard",
    network: card.network ?? "visa",
    cardFunction: card.cardFunction ?? "debit",
    textLayer:
      card.customText && card.customText.trim().length > 0
        ? {
            content: card.customText.trim(),
            x: 50,
            y: 64,
            size: "md",
            align: "center",
            color: "auto",
          }
        : null,
    iconLayer: card.customIcon
      ? {
          icon: card.customIcon,
          x: iconCoords.x,
          y: iconCoords.y,
          scale: 1,
          color: "auto",
        }
      : null,
    imageLayer:
      card.customImageData && card.customImageData.trim().length > 0
        ? {
            imageData: card.customImageData,
            opacity: card.customImageOpacity ?? 85,
            scale: 1,
            offsetX: 0,
            offsetY: 0,
          }
        : null,
  });
}

/**
 * Builds the clean factory-default WALK visual design for resetting a card.
 */
export function buildFactoryDefaultStudioDesign(
  card: CardRecord
): CardStudioDesign {
  const planTier = card.planTier ?? "standard";
  const plan = CARD_PLAN_CATALOG[planTier] ?? CARD_PLAN_CATALOG.standard;
  const preset =
    getCardColorPreset(plan.defaultColorPreset) ??
    CARD_COLOR_PRESETS.classic_forest;

  return sanitizeStudioDesign({
    version: 1,
    colorPreset: preset.id,
    pattern: "none",
    material: plan.defaultMaterial,
    planTier,
    network: card.network ?? "visa",
    cardFunction: card.cardFunction ?? "debit",
    textLayer: null,
    iconLayer: null,
    imageLayer: null,
  });
}

/**
 * Resolves what design the Card Studio should load initially:
 * restores a saved draft when present, otherwise opens the applied design.
 */
export function resolveInitialStudioDesign(card: CardRecord): {
  design: CardStudioDesign;
  appliedDesign: CardStudioDesign;
  restoredFromDraft: boolean;
} {
  const appliedDesign = buildAppliedStudioDesignFromCard(card);
  if (card.studioDraft && card.studioDraft.version === 1) {
    return {
      design: sanitizeStudioDesign(card.studioDraft),
      appliedDesign,
      restoredFromDraft: true,
    };
  }
  return {
    design: appliedDesign,
    appliedDesign,
    restoredFromDraft: false,
  };
}

export function areStudioDesignsEqual(
  a: CardStudioDesign,
  b: CardStudioDesign
): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/* -------------------------------------------------------------------------- */
/* Undo / Redo / Reset Pure State Machine                                     */
/* -------------------------------------------------------------------------- */

export interface StudioHistoryState {
  past: CardStudioDesign[];
  present: CardStudioDesign;
  future: CardStudioDesign[];
  initial: CardStudioDesign;
  lastSaved: CardStudioDesign;
}

export type StudioHistoryAction =
  | { type: "INIT"; design: CardStudioDesign; savedBaseline?: CardStudioDesign }
  | { type: "COMMIT"; next: CardStudioDesign }
  | { type: "REPLACE_PRESENT"; next: CardStudioDesign }
  | { type: "UNDO" }
  | { type: "REDO" }
  | { type: "RESET_TO_INITIAL" }
  | { type: "RESET_TO_TARGET"; target: CardStudioDesign }
  | { type: "MARK_SAVED"; saved: CardStudioDesign };

export function createStudioHistory(
  initial: CardStudioDesign,
  savedBaseline?: CardStudioDesign
): StudioHistoryState {
  return {
    past: [],
    present: initial,
    future: [],
    initial,
    lastSaved: savedBaseline ?? initial,
  };
}

export function studioHistoryReducer(
  state: StudioHistoryState,
  action: StudioHistoryAction
): StudioHistoryState {
  switch (action.type) {
    case "INIT":
      return createStudioHistory(action.design, action.savedBaseline);

    case "COMMIT": {
      if (areStudioDesignsEqual(state.present, action.next)) return state;
      const past = [...state.past, state.present].slice(-STUDIO_HISTORY_LIMIT);
      return {
        ...state,
        past,
        present: action.next,
        future: [],
      };
    }

    case "REPLACE_PRESENT": {
      // Used mid-drag so we don't spam 60 undo steps per second; caller commits snapshot on pointer up
      if (areStudioDesignsEqual(state.present, action.next)) return state;
      return {
        ...state,
        present: action.next,
      };
    }

    case "UNDO": {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      return {
        ...state,
        past: state.past.slice(0, -1),
        present: previous,
        future: [state.present, ...state.future].slice(0, STUDIO_HISTORY_LIMIT),
      };
    }

    case "REDO": {
      if (state.future.length === 0) return state;
      const [next, ...rest] = state.future;
      return {
        ...state,
        past: [...state.past, state.present].slice(-STUDIO_HISTORY_LIMIT),
        present: next,
        future: rest,
      };
    }

    case "RESET_TO_INITIAL": {
      if (areStudioDesignsEqual(state.present, state.initial)) return state;
      return {
        ...state,
        past: [...state.past, state.present].slice(-STUDIO_HISTORY_LIMIT),
        present: state.initial,
        future: [],
      };
    }

    case "RESET_TO_TARGET": {
      if (areStudioDesignsEqual(state.present, action.target)) return state;
      return {
        ...state,
        past: [...state.past, state.present].slice(-STUDIO_HISTORY_LIMIT),
        present: action.target,
        future: [],
      };
    }

    case "MARK_SAVED":
      return {
        ...state,
        present: action.saved,
        initial: action.saved,
        lastSaved: action.saved,
      };

    default:
      return state;
  }
}

/* -------------------------------------------------------------------------- */
/* Design Status & Review Summary Helpers                                     */
/* -------------------------------------------------------------------------- */

export interface StudioStatusDisplay {
  label: string;
  tone: "neutral" | "info" | "warning" | "success";
}

export function resolveStudioStatusDisplay(params: {
  designStatus?: CardDesignStatus;
  hasDraft: boolean;
  isDirty: boolean;
}): StudioStatusDisplay {
  if (params.isDirty) {
    return { label: "Alterações por guardar", tone: "warning" };
  }
  if (params.hasDraft || params.designStatus === "draft") {
    return { label: "Rascunho guardado", tone: "info" };
  }
  if (params.designStatus === "saved") {
    return { label: "Design guardado", tone: "success" };
  }
  return { label: "Design padrão", tone: "neutral" };
}

export interface StudioSummaryItem {
  label: string;
  value: string;
}

export function buildStudioDesignSummary(
  design: CardStudioDesign
): StudioSummaryItem[] {
  const preset =
    getCardColorPreset(design.colorPreset) ?? CARD_COLOR_PRESETS.classic_forest;
  const plan = CARD_PLAN_CATALOG[design.planTier] ?? CARD_PLAN_CATALOG.standard;
  const pattern =
    CARD_STUDIO_PATTERNS.find((p) => p.id === design.pattern) ??
    CARD_STUDIO_PATTERNS[0];
  const network = CARD_NETWORK_SPECS[design.network];
  const fn = CARD_FUNCTION_SPECS[design.cardFunction];

  const items: StudioSummaryItem[] = [
    { label: "Acabamento e cor", value: `${preset.name} (${plan.name})` },
    { label: "Padrão de superfície", value: pattern.label },
    { label: "Rede e modalidade", value: `${network.name} · ${fn.label}` },
  ];

  if (design.textLayer) {
    items.push({
      label: "Texto personalizado",
      value: `«${design.textLayer.content}»`,
    });
  } else {
    items.push({ label: "Texto personalizado", value: "Nenhum" });
  }

  if (design.iconLayer) {
    const iconMeta = CARD_CUSTOM_ICONS.find(
      (i) => i.id === design.iconLayer?.icon
    );
    items.push({
      label: "Ícone gravado",
      value: iconMeta ? iconMeta.label : design.iconLayer.icon,
    });
  } else {
    items.push({ label: "Ícone gravado", value: "Nenhum" });
  }

  if (design.imageLayer) {
    const galleryItem = CARD_ART_GALLERY.find(
      (g) => g.id === design.imageLayer?.imageData
    );
    items.push({
      label: "Imagem de fundo",
      value: galleryItem
        ? `${galleryItem.label} (${design.imageLayer.opacity}%)`
        : `Imagem carregada (${design.imageLayer.opacity}%)`,
    });
  } else {
    items.push({ label: "Imagem de fundo", value: "Nenhuma" });
  }

  return items;
}
