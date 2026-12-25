"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Fingerprint,
  KeyRound,
  Layers,
  ShieldCheck,
} from "lucide-react";
import {
  WALK_BRAND_EMBLEM_PATH,
  WalkBrandMark,
} from "@/components/brand/WalkBrandMark";
import { EditorialReveal, FloatingAmbient } from "./WalkBelowHeroMotion";
import { WalkSpotlightCard } from "./WalkSpotlightCard";
import { MotionMaskText, MotionSvgStroke } from "../motion/WalkMotionPrimitives";
import { WALK_MOTION } from "../motion/walk-motion-system";

const REAL_SECURITY_LAYERS = [
  {
    icon: ShieldCheck,
    title: "Sessões HttpOnly revogáveis",
    description:
      "Sessões assinadas no servidor com consulta e encerramento remoto de dispositivos ativos a partir da conta.",
  },
  {
    icon: KeyRound,
    title: "PIN de 4 dígitos no servidor",
    description:
      "Acesso rápido vinculado ao dispositivo com validação do lado do servidor e bloqueio progressivo.",
  },
  {
    icon: Fingerprint,
    title: "Biometria WebAuthn",
    description:
      "Autenticação criptográfica opcional com chave de acesso em dispositivos e navegadores compatíveis.",
  },
  {
    icon: Layers,
    title: "Ledger de dupla entrada",
    description:
      "Verificação de e-mail por código e movimentos contabilísticos auditáveis sem alterações silenciosas de saldo.",
  },
] as const;

/**
 * Sections E & F — Sober Security & Trust Architecture (#seguranca) followed
 * by an iconic, Hero-coherent Closing CTA transitioning seamlessly into Footer.
 */
export function WalkSecurityClosingSections() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div className="relative w-full max-w-full overflow-x-clip bg-[#050505] text-[#F5F7F6]">
      {/* Compact Light (#FAFBF9) -> Deep Obsidian (#050505) architectural seam */}
      <div
        aria-hidden="true"
        className="pointer-events-none h-10 sm:h-12 w-full select-none"
        style={{
          background:
            "linear-gradient(180deg, #FAFBF9 0%, #D9E2DC 18%, #131B16 64%, #050505 100%)",
        }}
      />

      {/* SECTION E — SEGURANÇA E CONFIANÇA */}
      <section
        id="seguranca"
        aria-labelledby="walk-security-heading"
        data-testid="walk-section-security"
        className="scroll-mt-20 mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 pt-10 pb-14 sm:pt-12 sm:pb-16 lg:pt-14 lg:pb-20"
      >
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-14">
          {/* Left Sculpted Security Shield Artwork */}
          <EditorialReveal className="lg:col-span-5 flex justify-center">
            <div
              aria-hidden="true"
              className="relative flex h-[280px] w-[280px] sm:h-[340px] sm:w-[340px] items-center justify-center select-none"
            >
              <svg
                viewBox="0 0 360 360"
                fill="none"
                className="h-full w-full"
              >
                <defs>
                  <radialGradient id="walk-shield-aura" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#00F58A" stopOpacity="0.24" />
                    <stop offset="52%" stopColor="#B7FF32" stopOpacity="0.08" />
                    <stop offset="100%" stopColor="#050505" stopOpacity="0" />
                  </radialGradient>
                  <linearGradient id="walk-shield-body" x1="180" y1="68" x2="180" y2="296" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#1D2720" />
                    <stop offset="48%" stopColor="#0E1410" />
                    <stop offset="100%" stopColor="#070A08" />
                  </linearGradient>
                  <linearGradient id="walk-shield-rim" x1="88" y1="74" x2="272" y2="288" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#B7FF32" stopOpacity="0.88" />
                    <stop offset="48%" stopColor="#00F58A" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.16" />
                  </linearGradient>
                </defs>

                {/* Controlled ambient emerald studio glow */}
                <motion.circle
                  cx="180"
                  cy="180"
                  r="168"
                  fill="url(#walk-shield-aura)"
                  animate={
                    prefersReducedMotion
                      ? undefined
                      : { opacity: [0.76, 1, 0.76] }
                  }
                  transition={{
                    duration: 4.8,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                />
                {/* Precision concentric rings */}
                <circle
                  cx="180"
                  cy="180"
                  r="142"
                  stroke="#FFFFFF"
                  strokeOpacity="0.06"
                  strokeWidth="1"
                />
                <motion.g
                  style={{ transformOrigin: "180px 180px" }}
                  animate={prefersReducedMotion ? undefined : { rotate: 360 }}
                  transition={{
                    duration: 34,
                    repeat: Infinity,
                    ease: "linear",
                  }}
                >
                  <circle
                    cx="180"
                    cy="180"
                    r="116"
                    stroke="#00F58A"
                    strokeOpacity="0.22"
                    strokeWidth="1"
                    strokeDasharray="4 6"
                  />
                  <circle cx="296" cy="180" r="3" fill="#B9FF00" />
                </motion.g>

                {/* Precision radial connection spokes drawn on viewport entry */}
                <MotionSvgStroke
                  d="M180 38 V66 M180 296 V322 M38 180 H90 M270 180 H322"
                  stroke="rgba(0, 245, 138, 0.28)"
                  strokeWidth={1.2}
                  duration={0.9}
                />

                {/* Outer Anodized Metallic Shield (fill + animated SVG stroke rim) */}
                <path
                  d="M180 68 L266 102 V176 C266 232 228 272 180 294 C132 272 94 232 94 176 V102 L180 68 Z"
                  fill="url(#walk-shield-body)"
                />
                <MotionSvgStroke
                  d="M180 68 L266 102 V176 C266 232 228 272 180 294 C132 272 94 232 94 176 V102 L180 68 Z"
                  stroke="url(#walk-shield-rim)"
                  strokeWidth={2.2}
                  duration={1.1}
                />
                {/* Inner beveled metallic contour */}
                <MotionSvgStroke
                  d="M180 84 L252 112 V175 C252 223 220 258 180 278 C140 258 108 223 108 175 V112 L180 84 Z"
                  stroke="rgba(255, 255, 255, 0.14)"
                  strokeWidth={1.1}
                  delay={0.2}
                  duration={0.95}
                />

                {/* Official WALK Emblem centered cleanly inside the shield */}
                <g transform="translate(120, 120) scale(0.3)">
                  <path
                    d={WALK_BRAND_EMBLEM_PATH}
                    fill="#B7FF32"
                    fillRule="evenodd"
                    clipRule="evenodd"
                  />
                </g>
              </svg>
            </div>
          </EditorialReveal>

          {/* Right High-Contrast Sober Security Architecture */}
          <EditorialReveal delay={0.08} className="lg:col-span-7">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/[0.10] bg-[#101311] px-3.5 py-1 text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[#00F58A]">
              <span>Segurança e transparência</span>
            </p>

            <h2
              id="walk-security-heading"
              className="mt-4 text-[clamp(1.9rem,4.6vw,2.95rem)] font-bold leading-[1.08] tracking-[-0.03em] text-[#F5F7F6]"
            >
              <MotionMaskText>
                Proteção construída em cada camada da conta.
              </MotionMaskText>
            </h2>

            <p className="mt-4 max-w-xl text-[15px] sm:text-[16px] leading-[1.65] text-[#9EA7A2]">
              Sem promessas vagas nem selos fictícios: cada mecanismo de acesso
              e registo da WALK é verificável na própria aplicação.
            </p>

            <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {REAL_SECURITY_LAYERS.map((layer, idx) => {
                const Icon = layer.icon;
                return (
                  <EditorialReveal
                    key={layer.title}
                    delay={0.06 + idx * WALK_MOTION.stagger.editorial}
                    y={14}
                  >
                    <WalkSpotlightCard
                      as="article"
                      spotlightTone="emerald"
                      className="h-full rounded-2xl border border-white/[0.08] bg-[#0B0E0C] p-5 hover:border-[#00F58A]/35"
                    >
                      <span
                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#00F58A]/25 bg-[#101A14] text-[#00F58A] transition-transform duration-200 group-hover:scale-105"
                        aria-hidden="true"
                      >
                        <Icon className="h-4 w-4" strokeWidth={2} />
                      </span>
                      <h3 className="mt-3.5 text-[15px] font-semibold text-[#F5F7F6]">
                        {layer.title}
                      </h3>
                      <p className="mt-1.5 text-[13px] leading-[1.6] text-[#959E99]">
                        {layer.description}
                      </p>
                    </WalkSpotlightCard>
                  </EditorialReveal>
                );
              })}
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-5 text-sm">
              <Link
                href="/seguranca"
                className="inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-[#B7FF32] underline-offset-4 transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B7FF32] rounded"
              >
                <span>Ver detalhes de segurança</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/legal/regulamentar"
                className="inline-flex min-h-[44px] items-center gap-1.5 font-medium text-[#9EA7A2] underline-offset-4 transition-colors hover:text-[#F5F7F6] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B7FF32] rounded"
              >
                <span>Informação regulamentar</span>
              </Link>
            </div>
          </EditorialReveal>
        </div>
      </section>

      {/* SECTION F — CHAMADA PARA AÇÃO FINAL (Hero-Coherent Closing Statement) */}
      <section
        aria-labelledby="walk-closing-cta-heading"
        data-testid="walk-section-closing-cta"
        className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 pb-12 sm:pb-16"
      >
        <EditorialReveal y={14}>
          <WalkSpotlightCard
            as="div"
            spotlightTone="lime"
            className="rounded-[28px] border border-white/[0.10] bg-[#0A0D0B] px-6 py-11 text-center sm:px-12 sm:py-14 shadow-[0_28px_72px_rgba(0,0,0,0.62)] hover:border-[#B9FF00]/28"
          >
            {/* Discreet SVG top emerald/lime radial studio lighting + Orbital-inspired luminous horizon */}
            <svg
              aria-hidden="true"
              viewBox="0 0 1120 420"
              fill="none"
              preserveAspectRatio="xMidYMin slice"
              className="pointer-events-none absolute inset-0 h-full w-full select-none"
            >
              <defs>
                <radialGradient id="walk-closing-aura" cx="50%" cy="6%" r="58%">
                  <stop offset="0%" stopColor="#B9FF00" stopOpacity="0.22" />
                  <stop offset="44%" stopColor="#00F58A" stopOpacity="0.08" />
                  <stop offset="100%" stopColor="#0A0D0B" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="walk-closing-horizon" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#0A0D0B" stopOpacity="0" />
                  <stop offset="30%" stopColor="#00F58A" stopOpacity="0.45" />
                  <stop offset="50%" stopColor="#B9FF00" stopOpacity="0.85" />
                  <stop offset="70%" stopColor="#00F58A" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#0A0D0B" stopOpacity="0" />
                </linearGradient>
              </defs>
              <rect width="1120" height="420" fill="url(#walk-closing-aura)" />
              <MotionSvgStroke
                d="M60 355 Q 560 275 1060 355"
                stroke="url(#walk-closing-horizon)"
                strokeWidth={1.6}
                duration={1.15}
              />
            </svg>

            <div className="relative z-10 mx-auto flex max-w-2xl flex-col items-center">
              {/* Premium Framed Official WALK Mark Medallion */}
              <FloatingAmbient amplitude={4} duration={5.4}>
                <div
                  aria-hidden="true"
                  className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#B9FF00]/35 bg-[#050505] shadow-[0_14px_34px_rgba(185,255,0,0.16)]"
                >
                  <WalkBrandMark variant="negative" size={38} decorative />
                </div>
              </FloatingAmbient>

              <h2
                id="walk-closing-cta-heading"
                className="mt-7 text-[clamp(2rem,5.4vw,3.3rem)] font-bold leading-[1.06] tracking-[-0.032em] text-[#F5F7F6]"
              >
                <MotionMaskText>Pronto para experimentar a WALK?</MotionMaskText>
              </h2>

              <p className="mt-4 max-w-lg text-[15px] sm:text-[16.5px] leading-[1.6] text-[#A2ABA6]">
                Cria a tua conta em poucos passos ou inicia sessão para gerir
                contas multimoeda, cartões e movimentos num só lugar.
              </p>

              <div className="mt-8 flex w-full max-w-sm flex-col items-stretch justify-center gap-3 sm:max-w-none sm:flex-row sm:items-center">
                <Link
                  href="/registar"
                  className="group/cta inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-[#B9FF00] px-8 text-[15px] font-bold text-[#080A08] shadow-[0_14px_36px_rgba(185,255,0,0.22)] transition-all duration-200 hover:bg-[#CAFF5C] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D8FF80] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0D0B]"
                >
                  <span>Criar conta</span>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover/cta:translate-x-0.5"
                    strokeWidth={2.4}
                    aria-hidden="true"
                  />
                </Link>

                <Link
                  href="/entrar"
                  className="inline-flex min-h-[52px] items-center justify-center rounded-full border border-white/[0.14] bg-[#131714] px-7 text-[15px] font-semibold text-[#F5F7F6] transition-all duration-200 hover:border-white/[0.28] hover:bg-[#1C211D] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0D0B]"
                >
                  Já tenho conta
                </Link>
              </div>

              <div className="mt-8 inline-flex items-center gap-2.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-3.5 py-1.5 text-xs font-medium text-[#9A9D98]">
                <img
                  src="/images/orbita-studio.png"
                  alt="ORBITA Studio"
                  className="h-5 w-5 rounded-full object-cover ring-1 ring-white/15"
                />
                <span>Concebido pela ORBITA Studio</span>
              </div>
            </div>
          </WalkSpotlightCard>
        </EditorialReveal>
      </section>
    </div>
  );
}
