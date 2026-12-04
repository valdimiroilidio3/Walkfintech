import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { WalkHeroSection } from "@/components/public/landing/WalkHeroSection";
import { WalkInteractiveCard3D } from "@/components/public/landing/WalkInteractiveCard3D";
import {
  DEFAULT_CARD_3D_LIMITS,
  LOW_POWER_CARD_3D_LIMITS,
  RESTING_CARD_3D_STATE,
  applyDeadzone,
  detectLowCapabilityDevice,
  isCard3DSettled,
  lerpCard3DState,
  mapOrientationToCard3D,
  mapPointerToCard3D,
  shortestAngleDelta,
} from "@/lib/card-3d-physics";

describe("WALK Hero — Interactive 3D Card Physics, Cursor Mask & Mobile Orientation Sensors", () => {
  it("maps desktop pointer coordinates to clamped subtle 3D rotation, radial light coords, and parallax", () => {
    // Center stays neutral
    const center = mapPointerToCard3D(0.5, 0.5);
    expect(center.rx).toBeCloseTo(0, 5);
    expect(center.ry).toBeCloseTo(0, 5);
    expect(center.cx).toBe(50);
    expect(center.cy).toBe(50);
    expect(center.px).toBe(0);
    expect(center.py).toBe(0);

    // Extreme out-of-bounds pointer is strictly clamped to safe physical tilt limits
    const farCorner = mapPointerToCard3D(1.8, -0.5);
    expect(farCorner.ry).toBe(DEFAULT_CARD_3D_LIMITS.maxRotateY);
    expect(farCorner.rx).toBe(DEFAULT_CARD_3D_LIMITS.maxRotateX);
    expect(farCorner.cx).toBe(100);
    expect(farCorner.cy).toBe(0);
    expect(farCorner.glare).toBeGreaterThan(0.5);

    // Low-power limits enforce tighter rotation bounds
    const lowPowerCorner = mapPointerToCard3D(1, 0, LOW_POWER_CARD_3D_LIMITS);
    expect(lowPowerCorner.rx).toBe(LOW_POWER_CARD_3D_LIMITS.maxRotateX);
    expect(lowPowerCorner.ry).toBe(LOW_POWER_CARD_3D_LIMITS.maxRotateY);
  });

  it("calibrates mobile DeviceOrientationEvent tilt around neutral pose, suppresses tremor via deadzone, and clamps extreme tilts", () => {
    const neutral = { beta: 45, gamma: 0 };

    // Micro hand tremor below deadzone produces zero rotation
    const tremor = mapOrientationToCard3D({ beta: 45.4, gamma: -0.3 }, neutral);
    expect(tremor.rx).toBe(0);
    expect(tremor.ry).toBe(0);

    // Moderate physical tilt produces smooth bounded 3D rotation and moving light
    const tilted = mapOrientationToCard3D({ beta: 58, gamma: 14 }, neutral);
    expect(tilted.rx).toBeLessThan(0);
    expect(tilted.ry).toBeGreaterThan(0);
    expect(Math.abs(tilted.rx)).toBeLessThanOrEqual(
      DEFAULT_CARD_3D_LIMITS.maxRotateX
    );
    expect(Math.abs(tilted.ry)).toBeLessThanOrEqual(
      DEFAULT_CARD_3D_LIMITS.maxRotateY
    );
    expect(tilted.cx).toBeGreaterThan(50);

    // Extreme tilt clamps cleanly without flipping mechanically
    const extreme = mapOrientationToCard3D({ beta: 140, gamma: 85 }, neutral);
    expect(Math.abs(extreme.rx)).toBeLessThanOrEqual(
      DEFAULT_CARD_3D_LIMITS.maxRotateX
    );
    expect(Math.abs(extreme.ry)).toBeLessThanOrEqual(
      DEFAULT_CARD_3D_LIMITS.maxRotateY
    );

    // Wrap-around angle helper handles -180/+180 discontinuity cleanly
    expect(shortestAngleDelta(-178, 179)).toBeCloseTo(3, 5);
    expect(applyDeadzone(0.4, 0.65)).toBe(0);
    expect(applyDeadzone(5, 0.65)).toBeCloseTo(4.35, 5);
  });

  it("converges smoothly via exponential smoothing and settles cleanly so requestAnimationFrame can sleep", () => {
    const target = mapPointerToCard3D(0.9, 0.2);
    let state = { ...RESTING_CARD_3D_STATE };
    expect(isCard3DSettled(state, target)).toBe(false);

    for (let i = 0; i < 90; i++) {
      state = lerpCard3DState(state, target, 0.14);
    }

    expect(isCard3DSettled(state, target)).toBe(true);
    expect(state.ry).toBeCloseTo(target.ry, 1);
    expect(state.rx).toBeCloseTo(target.rx, 1);
  });

  it("detects low-capability and save-data devices accurately", () => {
    expect(
      detectLowCapabilityDevice({ hardwareConcurrency: 2, deviceMemory: 8 })
    ).toBe(true);
    expect(
      detectLowCapabilityDevice({ hardwareConcurrency: 8, deviceMemory: 2 })
    ).toBe(true);
    expect(
      detectLowCapabilityDevice({
        hardwareConcurrency: 8,
        deviceMemory: 8,
        connection: { saveData: true },
      })
    ).toBe(true);
    expect(
      detectLowCapabilityDevice({
        hardwareConcurrency: 8,
        deviceMemory: 8,
        connection: { saveData: false },
      })
    ).toBe(false);
  });

  it("renders standalone interactive 3D WALK card with EMV chip, cursor-mask, parallax, touch-pan-y, keyboard accessibility, and zero phone mockup or third-party logos", () => {
    const cardHtml = renderToStaticMarkup(<WalkInteractiveCard3D />);

    expect(cardHtml).toContain('data-testid="walk-hero-3d-card-stage"');
    expect(cardHtml).toContain('data-testid="walk-hero-3d-card"');
    expect(cardHtml).toContain('data-testid="walk-card-cursor-light"');
    expect(cardHtml).toContain('data-testid="walk-card-cursor-mask"');
    expect(cardHtml).toContain('data-card-side="front"');
    expect(cardHtml).toContain('data-color-preset="lime_edition"');
    expect(cardHtml).toContain('data-testid="walk-card-digits"');
    expect(cardHtml).toContain("#B9FF00");
    expect(cardHtml).toContain("EDIÇÃO ESPECIAL");
    expect(cardHtml).toContain("perspective:1200px");
    expect(cardHtml).toContain("preserve-3d");
    expect(cardHtml).toContain("aspect-[1.586/1]");
    expect(cardHtml).toContain("mask-image");
    expect(cardHtml).toContain("touch-pan-y");
    expect(cardHtml).toContain('tabindex="0"');
    expect(cardHtml).toContain("focus-visible:ring-2");

    // No smartphone mockup frame, no permission prompt button, no unauthorized VISA/Mastercard logos, no fake 16-digit PANs
    expect(cardHtml).not.toContain("Dynamic Island");
    expect(cardHtml).not.toContain("Ativar inclinação 3D");
    expect(cardHtml).not.toContain("Centrar inclinação");
    expect(cardHtml).not.toMatch(/\b(Visa|Mastercard)\b/i);
    expect(cardHtml).not.toMatch(/\b\d{4}\s+\d{4}\s+\d{4}\s+\d{4}\b/);
  });

  it("renders the complete single-page 2-column WalkHeroSection with exact copy, benefits, CTAs, bottom 3-highlight strip, and legal/security access without inline login line or CSS blur halos", () => {
    const heroHtml = renderToStaticMarkup(<WalkHeroSection />);

    // Exact Eyebrow, 3-line Headline, Description
    expect(heroHtml).toContain("WALK FINTECH · O TEU DINHEIRO, AO TEU RITMO");
    expect(heroHtml).toContain("O teu dinheiro.");
    expect(heroHtml).toContain("O teu cartão.");
    expect(heroHtml).toContain("O teu controlo.");
    expect(heroHtml).toContain(
      "Gere a tua conta, acompanha as tuas operações e utiliza o teu cartão WALK de forma simples, diretamente na app."
    );

    // 3 concise benefits
    expect(heroHtml).toContain("Conta e operações num só lugar.");
    expect(heroHtml).toContain("Cartão virtual e físico.");
    expect(heroHtml).toContain("Gestão simples através da app.");

    // Real CTAs (and NO inline "Já tens conta? Entrar / Testar conta demo" line under hero CTAs)
    expect(heroHtml).toContain("Obter o cartão");
    expect(heroHtml).toContain("Descobrir a WALK");
    expect(heroHtml).toContain('href="/registar"');
    expect(heroHtml).toContain('href="#funcionalidades"');
    expect(heroHtml).not.toContain("Já tens conta?");
    expect(heroHtml).not.toContain("Testar conta demo");

    // Two-column desktop layout + dominant 3D card + compact bottom highlights & legal/security bar
    expect(heroHtml).toContain("lg:grid-cols-12");
    expect(heroHtml).toContain('data-testid="walk-hero-3d-card-stage"');
    expect(heroHtml).toContain('data-testid="walk-hero-highlights-strip"');
    expect(heroHtml).toContain("Contas em 4 moedas");
    expect(heroHtml).toContain("Como começar");
    expect(heroHtml).toContain("Controlo imediato");
    expect(heroHtml).toContain('data-testid="walk-hero-legal-bar"');
    expect(heroHtml).toContain('href="/seguranca"');
    expect(heroHtml).toContain('href="/legal/privacidade"');
    expect(heroHtml).toContain('href="/legal/termos"');
    expect(heroHtml).toContain('href="/legal/regulamentar"');

    // Craft & overflow safety
    expect(heroHtml).toContain("#050505");
    expect(heroHtml).toContain("overflow-x-clip");
    expect(heroHtml).not.toContain("blur-2xl");
    expect(heroHtml).not.toContain("blur-3xl");
  });
});
