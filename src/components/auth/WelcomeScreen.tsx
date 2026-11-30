"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { WalkLogo } from "@/components/brand/WalkLogo";
import { WalkAuthPhoneMockup } from "./WalkAuthPhoneMockup";

export function WelcomeScreen() {
  const prefersReducedMotion = useReducedMotion();

  const fadeItem = (delay: number, y = 12) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y },
          animate: { opacity: 1, y: 0 },
          transition: {
            duration: 0.42,
            delay,
            ease: [0.22, 1, 0.36, 1] as const,
          },
        };

  return (
    <section
      aria-labelledby="heading-welcome-walk"
      className="w-full py-2 sm:py-6"
    >
      {/* Mobile-first vertical showcase (smartphone centered on top, expressive copy & stacked rounded buttons below) */}
      <div className="lg:hidden flex flex-col items-center text-center space-y-6 max-w-sm mx-auto">
        <WalkAuthPhoneMockup compact />

        <div className="space-y-2.5 px-1">
          <motion.h1
            id="heading-welcome-walk-mobile"
            {...fadeItem(0.08, 12)}
            className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-[1.08]"
          >
            Bem-vindo à
            <span className="block text-[#21F58A] mt-0.5">WALK.</span>
          </motion.h1>

          <motion.p
            {...fadeItem(0.16, 10)}
            className="text-sm sm:text-base text-white/75 leading-relaxed max-w-xs mx-auto"
          >
            O teu dinheiro. Mais controlo. Mais possibilidades.
          </motion.p>
        </div>

        <motion.div
          {...fadeItem(0.24, 10)}
          className="w-full space-y-3 pt-1"
        >
          <Link
            href="/registar"
            className="flex min-h-[52px] w-full items-center justify-center rounded-full bg-[#008542] px-6 text-sm font-semibold text-white shadow-[0_10px_28px_rgba(0,133,66,0.34)] hover:bg-[#00994C] active:scale-[0.985] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21F58A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#07130F]"
          >
            Criar conta
          </Link>
          <Link
            href="/entrar"
            className="flex min-h-[52px] w-full items-center justify-center rounded-full border border-white/18 bg-white/[0.07] px-6 text-sm font-semibold text-white backdrop-blur-sm hover:bg-white/[0.13] active:scale-[0.985] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21F58A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#07130F]"
          >
            Já tenho conta
          </Link>
          <p className="pt-1 text-xs text-white/55">
            Queres explorar de imediato?{" "}
            <Link
              href="/entrar?demo=1"
              className="font-semibold text-white/90 underline underline-offset-4 hover:text-[#21F58A]"
            >
              Aceder à conta demo
            </Link>
          </p>
        </motion.div>
      </div>

      {/* Desktop balanced two-column composition */}
      <div className="hidden lg:grid lg:grid-cols-12 items-center gap-12">
        <div className="lg:col-span-6 space-y-7">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4 }}
            className="inline-flex items-center gap-2.5"
          >
            <WalkLogo variant="light" size="md" />
            <span className="h-1.5 w-1.5 rounded-full bg-[#21F58A]" aria-hidden="true" />
          </motion.div>

          <div className="space-y-4">
            <motion.h1
              id="heading-welcome-walk"
              {...fadeItem(0.08, 14)}
              className="text-5xl xl:text-[3.75rem] font-extrabold tracking-tight text-white leading-[1.04]"
            >
              Bem-vindo à{" "}
              <span className="block text-[#21F58A] mt-1">WALK.</span>
            </motion.h1>

            <motion.p
              {...fadeItem(0.16, 12)}
              className="text-lg text-white/75 leading-relaxed max-w-lg"
            >
              O teu dinheiro. Mais controlo. Mais possibilidades. Gere contas em
              EUR, USD, GBP e MZN, cartões configuráveis e movimentos sobre um
              ledger de dupla entrada num ambiente de demonstração seguro.
            </motion.p>
          </div>

          <motion.div
            {...fadeItem(0.24, 10)}
            className="flex flex-wrap items-center gap-3.5 pt-2"
          >
            <Link
              href="/registar"
              className="inline-flex min-h-[52px] min-w-[184px] items-center justify-center rounded-full bg-[#008542] px-8 text-sm font-semibold text-white shadow-[0_10px_28px_rgba(0,133,66,0.34)] hover:bg-[#00994C] active:scale-[0.985] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21F58A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#07130F]"
            >
              Criar conta
            </Link>
            <Link
              href="/entrar"
              className="inline-flex min-h-[52px] min-w-[184px] items-center justify-center rounded-full border border-white/18 bg-white/[0.07] px-8 text-sm font-semibold text-white backdrop-blur-sm hover:bg-white/[0.13] hover:border-white/30 active:scale-[0.985] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21F58A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#07130F]"
            >
              Já tenho conta
            </Link>
          </motion.div>

          <motion.p
            {...fadeItem(0.3, 8)}
            className="text-xs text-white/55"
          >
            Preferes testar sem registo?{" "}
            <Link
              href="/entrar?demo=1"
              className="font-semibold text-white/90 underline underline-offset-4 hover:text-[#21F58A]"
            >
              Entrar na conta de demonstração
            </Link>
          </motion.p>
        </div>

        <div className="lg:col-span-6 flex items-center justify-center">
          <WalkAuthPhoneMockup />
        </div>
      </div>
    </section>
  );
}
