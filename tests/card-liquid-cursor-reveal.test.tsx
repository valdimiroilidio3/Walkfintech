import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const { mockUseReducedMotion } = vi.hoisted(() => ({
  mockUseReducedMotion: vi.fn<() => boolean | null>(() => false),
}));

vi.mock("framer-motion", async (importOriginal) => {
  const actual = await importOriginal<typeof import("framer-motion")>();
  return {
    ...actual,
    useReducedMotion: () => mockUseReducedMotion(),
  };
});

import { WalkCard } from "@/components/cards/WalkCard";
import { WalkInteractiveCard3D } from "@/components/public/landing/WalkInteractiveCard3D";
import {
  DEFAULT_LIQUID_CONFIG,
  createInitialLiquidState,
  isDesktopLiquidPointer,
  isLiquidCursorIdle,
  mapNormalizedToLiquidCoords,
  stepLiquidCursorState,
} from "@/lib/liquid-cursor-physics";

describe("Desktop Strong Liquid Cursor Reveal — Physics & Card Surfaces", () => {
  afterEach(() => {
    mockUseReducedMotion.mockReturnValue(false);
    vi.restoreAllMocks();
  });

  it("activates strictly on desktop fine pointers and never on touch pointers", () => {
    expect(isDesktopLiquidPointer("mouse")).toBe(true);
    expect(isDesktopLiquidPointer("pen")).toBe(true);
    expect(isDesktopLiquidPointer("touch")).toBe(false);
  });

  it("simulates a 4-node organic coupled liquid metaball pool with velocity stretch and clean idle settle", () => {
    let state = createInitialLiquidState(DEFAULT_LIQUID_CONFIG);
    expect(isLiquidCursorIdle(state)).toBe(true);

    // Pointer enters left side and sweeps rapidly rightward across the card
    const start = mapNormalizedToLiquidCoords(0.15, 0.5);
    state.targetX = start.x;
    state.targetY = start.y;
    state.active = true;
    state.nodes.forEach((n) => {
      n.x = start.x;
      n.y = start.y;
    });

    // Bloom over 25 frames
    for (let f = 0; f < 25; f++) {
      state = stepLiquidCursorState(state, f * 0.016, DEFAULT_LIQUID_CONFIG);
    }
    expect(state.reveal).toBeGreaterThan(0.9);
    // Strong desktop core pool radius
    expect(state.nodes[1].rx).toBeGreaterThan(60);

    // Rapid horizontal sweep produces velocity stretch & trailing wake chain
    const target = mapNormalizedToLiquidCoords(0.88, 0.45);
    state.targetX = target.x;
    state.targetY = target.y;
    for (let f = 25; f < 31; f++) {
      state = stepLiquidCursorState(state, f * 0.016, DEFAULT_LIQUID_CONFIG);
    }

    const [lead, core, wake, tail] = state.nodes;
    expect(lead.x).toBeGreaterThan(core.x);
    expect(core.x).toBeGreaterThan(wake.x);
    expect(wake.x).toBeGreaterThan(tail.x);
    // Velocity elongates lead droplet horizontally beyond its vertical radius
    expect(lead.rx).toBeGreaterThan(lead.ry * 1.15);

    // Leaving contracts liquid completely back to idle so rAF sleeps
    state.active = false;
    for (let f = 31; f < 160; f++) {
      state = stepLiquidCursorState(state, f * 0.016, DEFAULT_LIQUID_CONFIG);
    }
    expect(isLiquidCursorIdle(state)).toBe(true);
    expect(state.reveal).toBe(0);
  });

  it("renders strong desktop-only SVG gooey liquid portal on WalkInteractiveCard3D with obsidian/lime duality", () => {
    const html = renderToStaticMarkup(<WalkInteractiveCard3D />);

    expect(html).toContain('data-testid="walk-card-liquid-reveal"');
    expect(html).toContain('data-liquid-variant="hero-lime"');
    expect(html).toContain('data-liquid-desktop-only="true"');
    expect(html).toContain("[@media(hover:hover)_and_(pointer:fine)]:block");
    expect(html).toContain("feColorMatrix");
    expect(html).toContain("feGaussianBlur");
    expect(html).toContain("walk-liquid-rim-mask-");
    expect(html).not.toContain("blur-2xl");
    expect(html).not.toContain("blur-3xl");
  });

  it("renders polarity-matched strong liquid reveal on dark and light WalkCard instances and disables in studioMode, flipped, frozen, or reduced motion", () => {
    const darkHtml = renderToStaticMarkup(
      <WalkCard
        tier="walk_emerald"
        material="matte_titanium"
        accent="emerald"
        holderName="INÊS FERREIRA"
        last4="4821"
        expiryDisplay="09/29"
        currency="EUR"
      />
    );
    expect(darkHtml).toContain('data-testid="walk-card-liquid-reveal"');
    expect(darkHtml).toContain('data-liquid-variant="app-dark"');
    expect(darkHtml).toContain('data-testid="walk-card-liquid-perimeter"');

    const lightHtml = renderToStaticMarkup(
      <WalkCard
        tier="walk_pearl"
        material="polymer"
        accent="emerald"
        holderName="INÊS FERREIRA"
        last4="4821"
        expiryDisplay="09/29"
        currency="EUR"
      />
    );
    expect(lightHtml).toContain('data-liquid-variant="app-light"');

    // Disabled in Card Studio editing mode
    const studioHtml = renderToStaticMarkup(
      <WalkCard
        tier="walk_emerald"
        material="matte_titanium"
        accent="emerald"
        holderName="INÊS FERREIRA"
        last4="4821"
        expiryDisplay="09/29"
        studioMode
      />
    );
    expect(studioHtml).not.toContain('data-testid="walk-card-liquid-reveal"');

    // Disabled when flipped to back face
    const flippedHtml = renderToStaticMarkup(
      <WalkCard
        tier="walk_emerald"
        material="matte_titanium"
        accent="emerald"
        holderName="INÊS FERREIRA"
        last4="4821"
        expiryDisplay="09/29"
        flipped
      />
    );
    expect(flippedHtml).not.toContain('data-testid="walk-card-liquid-reveal"');

    // Disabled when card is frozen
    const frozenHtml = renderToStaticMarkup(
      <WalkCard
        tier="walk_emerald"
        material="matte_titanium"
        accent="emerald"
        holderName="INÊS FERREIRA"
        last4="4821"
        expiryDisplay="09/29"
        status="frozen"
      />
    );
    expect(frozenHtml).not.toContain('data-testid="walk-card-liquid-reveal"');

    // Disabled when prefers-reduced-motion is active
    mockUseReducedMotion.mockReturnValue(true);
    const reducedHeroHtml = renderToStaticMarkup(<WalkInteractiveCard3D />);
    const reducedAppHtml = renderToStaticMarkup(
      <WalkCard
        tier="walk_emerald"
        material="matte_titanium"
        accent="emerald"
        holderName="INÊS FERREIRA"
        last4="4821"
        expiryDisplay="09/29"
      />
    );
    expect(reducedHeroHtml).not.toContain('data-testid="walk-card-liquid-reveal"');
    expect(reducedAppHtml).not.toContain('data-testid="walk-card-liquid-reveal"');
  });
});
