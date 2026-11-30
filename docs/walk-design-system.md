# WALK Fintech — Design System, Brand Iconography & 3D Card Specification

## 1. Core Brand Palette (`src/lib/design-tokens.ts`)

| Token | Hex | Role |
| --- | --- | --- |
| `white` | `#FFFFFF` | High-contrast surfaces, Pearl card base, dark-mode text |
| `walkGreen` | `#008542` | Brand signature recognition accent, primary actions, Emerald edition |
| `forest` | `#003328` | Deep institutional surface, Forest edition, dark badge backdrops |
| `obsidian` | `#0F0F0F` | Deep neutral ink, Obsidian card body, high-contrast UI anchors |

## 2. Original WALK Brand Mark (`src/components/brand/WalkBrandMark.tsx`)

Built on a `32×32` architectural grid with balanced optical weight (`3.2px` primary stroke) and a shared upper circulation node uniting two forward-angled kinetic strides.

| Variant | Usage |
| --- | --- |
| `primary` | Dual-tone Forest (`#003328`) + WALK Green (`#008542`) for light surfaces |
| `negative` | High-contrast white + luminous green for dark/forest backdrops |
| `avatar` | Rounded squircle container (`#003328`) for app icons, avatars, and badges |
| `mono` | Single-color `currentColor` mark for embossing, print, and receipts |
| `compact` | Simplified bold geometry (`24×24`) tuned for `16px–20px` micro contexts |
| `card` | Precision etched mark tuned for 3D card surfaces and metallic EMV chips |

## 3. Functional Icon Family (`src/components/brand/WalkIcon.tsx`)

Unified `24×24` viewBox, `1.75px` default stroke weight, rounded caps/joints, monochrome `currentColor`:

`home`, `cards`, `transfers`, `activity`, `accounts`, `fx`, `security`, `notifications`, `profile`, `settings`, `help`, `card-lock`, `card-unlock`.

## 4. WALK 3D Card Editions (`src/components/cards/`)

All five editions are visual concepts persisted transparently via `/api/cards` and `/api/cards/[id]` without claiming unimplemented commercial tiers or bank licensing. Legacy DB values (`walk_plus`, `walk_premium`, `walk_dark`, `walk_black`) resolve deterministically via `resolveCardVariant()`.

| Edition | Key | Character |
| --- | --- | --- |
| **WALK Forest — Signature** | `walk_forest` | Deep satin-matte forest green, embossed WALK kinetic mark, circulation ribbons, satin-gold chip |
| **WALK Obsidian — Black** | `walk_obsidian` | Graphite-black brushed metal, debossed monolith, spot-varnish geometric facets, dark titanium chip |
| **WALK Emerald — Digital** | `walk_emerald` | Brand `#008542` → `#003328` gradient, contemporary financial liquidity waves, brushed-silver chip |
| **WALK Pearl — Minimal** | `walk_pearl` | Pure pearl white, dark architectural typography, fine guilloché contours, discreet silver chip |
| **WALK Pulse — Limited Edition** | `walk_pulse` | Experimental obsidian + emerald orbital constellation, precision telemetry arcs, dual-tone chip |

## 5. 3D Depth, Interaction & Accessibility Rules

- Pure CSS 3D (`perspective: 1200px`, `preserve-3d`, subtle lateral core edge thickness, dynamic contact + ambient shadows, internal artwork parallax) — no heavy WebGL dependency required.
- Pointer tilt and specular sheen activate on desktop pointer devices without locking touch scroll on mobile.
- Explicit keyboard-accessible controls for **Front/Back flip**, **Show/Hide sensitive digits**, and **Card/Variant selection**.
- Strict `prefers-reduced-motion` support via `useReducedMotion()`: disables continuous/tilt movement and renders instant crisp state transitions.
- Full PAN and CVV are never generated, stored, or rendered in plaintext (`CVV •••`).
