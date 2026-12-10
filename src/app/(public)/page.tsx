import type { Metadata, Viewport } from "next";
import { WalkHeroSection } from "@/components/public/landing/WalkHeroSection";
import { WalkScrollProgressRail } from "@/components/public/landing/motion/WalkMotionPrimitives";
import { WalkTransitionStrip } from "@/components/public/landing/sections/WalkTransitionStrip";
import { WalkEditorialBenefitsSection } from "@/components/public/landing/sections/WalkEditorialBenefitsSection";
import { WalkProductExperienceSection } from "@/components/public/landing/sections/WalkProductExperienceSection";
import { WalkHowItWorksSection } from "@/components/public/landing/sections/WalkHowItWorksSection";
import { WalkFaqSection } from "@/components/public/landing/sections/WalkFaqSection";
import { WalkSecurityClosingSections } from "@/components/public/landing/sections/WalkSecurityClosingSections";

export const metadata: Metadata = {
  title: "WALK Fintech — O teu dinheiro. O teu cartão. O teu controlo.",
  description:
    "Gere a tua conta multimoeda em EUR, USD, GBP e MZN, acompanha as tuas operações e utiliza o teu cartão WALK virtual ou físico diretamente na app.",
  openGraph: {
    siteName: "WALK Fintech",
    locale: "pt_PT",
    type: "website",
    title: "WALK Fintech — O teu dinheiro. O teu cartão. O teu controlo.",
    description:
      "Gere a tua conta multimoeda em EUR, USD, GBP e MZN, acompanha as tuas operações e utiliza o teu cartão WALK virtual ou físico diretamente na app.",
    images: [
      {
        url: "/icon-512.png",
        width: 512,
        height: 512,
        alt: "WALK Fintech",
      },
    ],
  },
};

/**
 * The landing is the one deliberately dark public surface, so it keeps a dark
 * browser chrome instead of the light one declared by the public layout.
 */
export const viewport: Viewport = {
  themeColor: "#050505",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/** Keeps the dark browser chrome while the page itself is dark. */
const LANDING_DARK_LOCK = `(function(){try{var r=document.documentElement;r.dataset.theme='dark';r.style.colorScheme='dark';}catch(e){}})();`;

export default function HomePage() {
  return (
    <div
      data-theme-lock="dark"
      className="relative overflow-x-clip bg-[#050505] text-[#F5F7F6]"
    >
      <script dangerouslySetInnerHTML={{ __html: LANDING_DARK_LOCK }} />
      {/* Global GPU scroll-progress hairline (respects prefers-reduced-motion) */}
      <WalkScrollProgressRail />

      {/* HERO PRINCIPAL — Cinematic Motion Entrance + Interactive 3D Card */}
      <WalkHeroSection />

      {/* SECÇÃO A — Architectural dark-to-light luminous transition + verified platform bar */}
      <WalkTransitionStrip />

      {/* SECÇÃO B — Asymmetric Editorial Benefits Bento (#funcionalidades) */}
      <WalkEditorialBenefitsSection />

      {/* SECÇÃO C — Interactive Layered Product Experience (#cartoes) */}
      <WalkProductExperienceSection />

      {/* SECÇÃO D — Connected 3-Step Real Product Flow (#como-funciona) */}
      <WalkHowItWorksSection />

      {/* SECÇÃO E — Transparent FAQ (#faq) */}
      <WalkFaqSection />

      {/* SECÇÕES F & G — Sober Security Architecture (#seguranca) + Iconic Closing CTA */}
      <WalkSecurityClosingSections />
    </div>
  );
}
