import Link from "next/link";
import { ArrowRight } from "lucide-react";

interface PublicPageHeroProps {
  eyebrow: string;
  title: string;
  accent?: string;
  description: string;
  ctaHref?: string;
  ctaLabel?: string;
}

export function PublicPageHero({
  eyebrow,
  title,
  accent,
  description,
  ctaHref = "/registar",
  ctaLabel = "Explorar na aplicação",
}: PublicPageHeroProps) {
  return (
    <section className="walk-forest-grid text-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="max-w-3xl space-y-5">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#7CE0AA]">
            {eyebrow}
          </p>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.1]">
            {title}{" "}
            {accent && (
              <span className="font-serif italic font-normal text-[#7CE0AA]">
                {accent}
              </span>
            )}
          </h1>
          <p className="text-base sm:text-lg text-white/75 leading-relaxed">
            {description}
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <Link
              href={ctaHref}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-walk-green px-5 text-sm font-semibold text-white hover:bg-walk-green-hover transition-colors"
            >
              {ctaLabel}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/entrar?demo=1"
              className="inline-flex h-11 items-center rounded-xl border border-white/25 bg-white/5 px-5 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
            >
              Aceder à conta Demo
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
