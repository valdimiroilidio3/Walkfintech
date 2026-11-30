# WALK Fintech — Design System, Brand Iconography & 3D Card Specification

## 1. Core Brand Palette (`src/lib/design-tokens.ts`)

| Token | Hex | Role |
| --- | --- | --- |
| `white` | `#FFFFFF` | High-contrast surfaces, Pearl card base, dark-mode text |
| `walkGreen` | `#008542` | Brand signature recognition accent, primary actions, Emerald edition |
| `forest` | `#003328` | Deep institutional surface, Forest edition, dark badge backdrops |
| `obsidian` | `#0F0F0F` | Deep neutral ink, Obsidian card body, high-contrast UI anchors |

## 2. Official WALK Brand Mark, Logo & Favicon Assets (`src/components/brand/WalkBrandMark.tsx`)

Derived directly from the official WALK Fintech emblem (mint `#56F1A3` silhouette on black `#000000` tile) with pixel-accurate vector geometry (`400×400` grid, `fillRule="evenodd"` eye cutouts) and multi-resolution raster/ICO assets:

- **Favicon & App Icons:** `src/app/favicon.ico`, `src/app/icon.png`, `src/app/apple-icon.png`, `public/favicon.ico`, `public/walk-icon.svg`, `public/walk-logo.png`, `public/icon-192.png`, `public/icon-512.png`, `public/apple-touch-icon.png`, `public/manifest.webmanifest`.

| Variant | Usage |
| --- | --- |
| `primary` | Rounded dark tile (`#000000`) with vivid mint emblem (`#56F1A3`) for light headers and surfaces |
| `negative` | High-contrast vivid mint (`#56F1A3`) silhouette directly over deep forest/dark backdrops |
| `avatar` | Official app icon / squircle badge (`#000000` + `#56F1A3`) for headers, sidebar, and avatars |
| `mono` | Single-color `currentColor` mark with cutout eyes for embossing, print, and receipts |
| `compact` | Tightly framed silhouette tuned for `16px–20px` micro contexts |
| `card` | Precision etched silhouette tuned for 3D card surfaces and metallic EMV chips |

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
