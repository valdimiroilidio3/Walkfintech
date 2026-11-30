import Link from "next/link";
import { WalkLogo } from "@/components/brand/WalkLogo";

export function PublicFooter() {
  return (
    <footer className="border-t border-white/[0.07] bg-[#06110B] text-[#A8B6AC]">
      <div className="mx-auto max-w-[1140px] px-5 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#19D83F] text-[#07140D]"
              >
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
                  <path
                    d="M2.5 3.5L5.2 12.5L8 6.2L10.8 12.5L13.5 3.5"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <WalkLogo variant="light" size="sm" />
              <span className="text-[10px] font-semibold tracking-[0.2em] uppercase text-[#A8B6AC]">
                FINTECH
              </span>
            </div>

            <p className="text-base font-semibold tracking-tight text-white">
              O teu dinheiro. O teu mundo. WALK.
            </p>
            <p className="max-w-sm text-sm leading-relaxed text-[#A8B6AC]">
              Plataforma fintech multimoeda para gerir contas em EUR, USD, GBP e
              MZN, cartões configuráveis, câmbio transparente e movimentos com
              precisão contabilística de dupla entrada.
            </p>

            <div className="pt-1 flex flex-wrap gap-2.5">
              <Link
                href="/registar"
                className="inline-flex h-9 items-center rounded-full bg-[#19D83F] px-5 text-xs font-semibold text-[#07140D] hover:bg-[#22E448] transition-colors"
              >
                Começar agora
              </Link>
              <Link
                href="/entrar?demo=1"
                className="inline-flex h-9 items-center rounded-full border border-white/15 bg-white/[0.04] px-4 text-xs font-semibold text-white hover:border-[#19D83F]/50 hover:text-[#19D83F] transition-colors"
              >
                Explorar demonstração
              </Link>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-white/50">
              Produto
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link href="/contas" className="hover:text-white transition-colors">
                  Contas multimoeda
                </Link>
              </li>
              <li>
                <Link href="/cartoes" className="hover:text-white transition-colors">
                  Cartões WALK
                </Link>
              </li>
              <li>
                <Link href="/produto" className="hover:text-white transition-colors">
                  Funcionalidades
                </Link>
              </li>
              <li>
                <Link href="/pagamentos" className="hover:text-white transition-colors">
                  Transferências e pagamentos
                </Link>
              </li>
              <li>
                <Link href="/viagens" className="hover:text-white transition-colors">
                  Viagens e câmbio
                </Link>
              </li>
              <li>
                <Link href="/precos" className="hover:text-white transition-colors">
                  Preços conceptuais
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-white/50">
              Aplicação & Suporte
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link href="/entrar" className="hover:text-white transition-colors">
                  Aceder à conta
                </Link>
              </li>
              <li>
                <Link href="/registar" className="hover:text-white transition-colors">
                  Criar conta
                </Link>
              </li>
              <li>
                <Link href="/app" className="hover:text-white transition-colors">
                  Abrir aplicação
                </Link>
              </li>
              <li>
                <Link href="/seguranca" className="hover:text-white transition-colors">
                  Segurança
                </Link>
              </li>
              <li>
                <Link href="/ajuda" className="hover:text-white transition-colors">
                  Centro de ajuda
                </Link>
              </li>
              <li>
                <Link href="/contacto" className="hover:text-white transition-colors">
                  Contacto
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-white/50">
              Privacidade & Legal
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link href="/sobre" className="hover:text-white transition-colors">
                  Sobre a WALK
                </Link>
              </li>
              <li>
                <Link
                  href="/legal/privacidade"
                  className="hover:text-white transition-colors"
                >
                  Política de privacidade
                </Link>
              </li>
              <li>
                <Link
                  href="/legal/termos"
                  className="hover:text-white transition-colors"
                >
                  Termos de utilização
                </Link>
              </li>
              <li>
                <Link
                  href="/legal/regulamentar"
                  className="hover:text-white transition-colors"
                >
                  Informação regulamentar
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-7 border-t border-white/[0.08] space-y-3 text-xs text-[#A8B6AC]/75 leading-relaxed">
          <p>
            <strong className="text-white/85">Nota de transparência:</strong>{" "}
            Esta instância pública e aplicacional da WALK Fintech funciona como
            ambiente de demonstração técnica integrada com dados sintéticos
            isolados. Não movimenta fundos reais, não constitui oferta bancária
            comercial nem afirma licenciamento bancário ou proteção de depósitos.
            A disponibilização futura de serviços regulados depende de
            autorização e parceiros licenciados nas jurisdições aplicáveis.
          </p>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2">
            <p>© {new Date().getFullYear()} WALK Fintech. Todos os direitos reservados.</p>
            <p className="font-mono text-[11px] text-[#A8B6AC]/60">
              EUR · USD · GBP · MZN
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
