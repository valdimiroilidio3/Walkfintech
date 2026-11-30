import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, Globe, ShieldCheck, Sparkles, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import type { HeroBenefitIconKey, HeroBenefitItem } from "./landing-tokens";

interface ActionLinkProps {
  href: string;
  children: ReactNode;
  className?: string;
  showArrow?: boolean;
  ariaLabel?: string;
}

/**
 * High-contrast WALK primary conversion button (#00F58A on #020806).
 */
export function PrimaryButton({
  href,
  children,
  className,
  showArrow = true,
  ariaLabel,
}: ActionLinkProps) {
  return (
    <Link
      href={href}
      aria-label={ariaLabel}
      className={cn(
        "group relative inline-flex min-h-[52px] items-center justify-center gap-2.5 overflow-hidden rounded-full bg-[#00F58A] px-7 text-[15px] font-semibold text-[#020806] shadow-[0_14px_34px_rgba(0,245,138,0.24)] transition-all duration-200",
        "hover:bg-[#18FF9A] hover:shadow-[0_18px_42px_rgba(0,245,138,0.34)] active:scale-[0.985]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A2FFC9] focus-visible:ring-offset-2 focus-visible:ring-offset-[#020806]",
        className
      )}
    >
      {/* Subtle controlled top edge light highlight */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-white/75 to-transparent opacity-70 transition-opacity group-hover:opacity-100"
      />
      <span>{children}</span>
      {showArrow && (
        <ArrowRight
          className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      )}
    </Link>
  );
}

/**
 * Secondary dark-glass conversion button with refined emerald-tinted hairline border.
 */
export function SecondaryButton({
  href,
  children,
  className,
  ariaLabel,
}: Omit<ActionLinkProps, "showArrow">) {
  return (
    <Link
      href={href}
      aria-label={ariaLabel}
      className={cn(
        "inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full border border-[rgba(160,255,205,0.24)] bg-[#06130F]/85 px-7 text-[15px] font-semibold text-[#F5F8F6] backdrop-blur-sm transition-all duration-200",
        "hover:border-[#00F58A]/60 hover:bg-[#0B1A15] hover:text-[#A2FFC9] active:scale-[0.985]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F58A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#020806]",
        className
      )}
    >
      {children}
    </Link>
  );
}

function BenefitIcon({ icon }: { icon: HeroBenefitIconKey }) {
  switch (icon) {
    case "zap":
      return <Zap className="h-4 w-4" strokeWidth={2} aria-hidden="true" />;
    case "shield":
      return (
        <ShieldCheck className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
      );
    case "globe":
      return <Globe className="h-4 w-4" strokeWidth={2} aria-hidden="true" />;
    case "sparkles":
      return <Sparkles className="h-4 w-4" strokeWidth={2} aria-hidden="true" />;
  }
}

/**
 * Discreet dark-glass benefit card for the Hero 4-benefit grid.
 */
export function FeatureCard({
  item,
  className,
}: {
  item: HeroBenefitItem;
  className?: string;
}) {
  return (
    <article
      className={cn(
        "group rounded-2xl border border-[rgba(160,255,205,0.14)] bg-[#0B1A15]/80 p-3.5 sm:p-4 backdrop-blur-sm transition-all duration-200",
        "hover:-translate-y-0.5 hover:border-[rgba(160,255,205,0.32)] hover:bg-[#0E221B]/90",
        className
      )}
    >
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden="true"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[rgba(160,255,205,0.18)] bg-[#06130F] text-[#00F58A] transition-colors group-hover:border-[#00F58A]/45"
        >
          <BenefitIcon icon={item.icon} />
        </span>
        <h2 className="text-[14px] font-semibold tracking-tight text-[#F5F8F6]">
          {item.title}
        </h2>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-[#A1ADA7]">
        {item.description}
      </p>
    </article>
  );
}
