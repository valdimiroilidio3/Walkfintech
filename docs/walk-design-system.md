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

## 6. Tema: onde o dark mode existe (e onde não existe)

**Decisão de marca: o site público é light-only.** Não é uma funcionalidade em falta — é uma escolha, para que a identidade mineral (off-white, verde-floresta) não mude de significado conforme a preferência do sistema operativo do visitante.

| Superfície | Tema | Onde é decidido |
| --- | --- | --- |
| Landing `/` | **Dark** (única exceção pública) | `src/app/(public)/page.tsx` + componentes em `src/components/public/landing/*` |
| Restantes páginas públicas (`/precos`, `/cartoes`, `/contas`, `/viagens`, `/pagamentos`, `/seguranca`, `/sobre`, `/ajuda`, `/contacto`, legais) | **Light** | `.walk-public-shell` em `src/app/globals.css` |
| Aplicação autenticada (`/app/*`), autenticação e onboarding | **Light + Dark** (preferência do utilizador) | `ThemeProvider` + `html.dark` |

### Como a decisão é imposta (três camadas)

1. **Tokens** — `.walk-public-shell` redeclara todos os tokens de cor e fixa `color-scheme: light`. Nenhum componente público usa variantes `dark:` (0 ocorrências em `src/components/public`, `src/components/layout` e `src/app/(public)`), por isso a classe `dark` no `<html>` não tem efeito visual no site público.
2. **Comportamento** — o `(public)/layout.tsx` marca o wrapper com `data-theme-lock="light"` e a landing acrescenta um `data-theme-lock="dark"` mais interior, que ganha por ser o mais específico. O `ThemeProvider` resolve esse lock em `applyThemeToDocument()` e recusa pintar o tema contrário dentro do shell, inclusive quando o utilizador tem a preferência "dark" ou "system" guardada, ou quando o sistema muda de tema a meio da visita. Num shell bloqueado só o chrome nativo (`color-scheme`) muda: a classe global `dark` não é aplicada, para não competir com os tokens do próprio shell.
3. **Primeiro paint e chrome do browser** — um script inline no layout público repõe `light` no `<html>` antes de o conteúdo pintar (o script de tema da raiz corre em todas as rotas), e o `viewport.themeColor` fixa a barra do browser no claro (`#F7F8F7`). A landing sobrepõe-no com `#050505`.

### Se um dia se quiser dark no site público

O custo não está nos componentes (que usam tokens), está nos hex fixos das páginas internas (`#F7F8F7`, `#141716`, `#DCE2DF`, `#003328`…) e nas ilustrações SVG. O caminho previsto:

1. passar esses hex a `var(--bg-surface)`, `var(--text-primary)`, etc. (secção 1);
2. remover `data-theme-lock` do layout público e o script de lock;
3. declarar os valores dark do shell público em `html.dark .walk-public-shell`;
4. manter `themeColor` com pares `media` para claro/escuro.

Até lá, qualquer superfície nova no site público deve nascer em claro.
