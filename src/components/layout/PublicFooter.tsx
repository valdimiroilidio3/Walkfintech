import Link from "next/link";
import { WalkBrandMark } from "@/components/brand/WalkBrandMark";
import { WalkLogo } from "@/components/brand/WalkLogo";

export function PublicFooter() {
  return (
    <footer
      className="border-t border-[rgba(160,255,205,0.12)] bg-[#020806] text-[#A1ADA7]"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-2.5">
              <WalkBrandMark variant="avatar" size={30} decorative />
              <WalkLogo variant="light" size="sm" showMark={false} />
              <span className="text-[10px] font-semibold tracking-[0.2em] uppercase text-[#A1ADA7]">
                FINTECH
              </span>
            </div>

            <p className="text-base font-semibold tracking-tight text-[#F5F8F6]">
              O teu dinheiro. Mais controlo. Mais possibilidades.
            </p>
            <p className="max-w-sm text-sm leading-relaxed text-[#A1ADA7]">
              Plataforma fintech multimoeda para gerir contas em EUR, USD, GBP e
              MZN, cartões configuráveis, câmbio transparente e movimentos com
              precisão contabilística de dupla entrada.
            </p>

            <div className="pt-1 flex flex-wrap gap-2.5">
              <Link
                href="/registar"
                className="inline-flex h-10 items-center rounded-full bg-[#00F58A] px-5 text-xs font-semibold text-[#020806] hover:bg-[#18FF9A] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A2FFC9]"
              >
                Criar conta
              </Link>
              <Link
                href="/entrar?demo=1"
                className="inline-flex h-10 items-center rounded-full border border-[rgba(160,255,205,0.22)] bg-[#06130F] px-4 text-xs font-semibold text-[#F5F8F6] hover:border-[#00F58A]/60 hover:text-[#00F58A] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F58A]"
              >
                Aceder à conta demo
              </Link>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#F5F8F6]/55">
              Produto
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link href="/contas" className="hover:text-[#F5F8F6] transition-colors">
                  Contas multimoeda
                </Link>
              </li>
              <li>
                <Link href="/cartoes" className="hover:text-[#F5F8F6] transition-colors">
                  Cartões WALK
                </Link>
              </li>
              <li>
                <Link href="/produto" className="hover:text-[#F5F8F6] transition-colors">
                  Funcionalidades
                </Link>
              </li>
              <li>
                <Link href="/pagamentos" className="hover:text-[#F5F8F6] transition-colors">
                  Transferências e pagamentos
                </Link>
              </li>
              <li>
                <Link href="/viagens" className="hover:text-[#F5F8F6] transition-colors">
                  Viagens e câmbio
                </Link>
              </li>
              <li>
                <Link href="/precos" className="hover:text-[#F5F8F6] transition-colors">
                  Preços conceptuais
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#F5F8F6]/55">
              Aplicação & Suporte
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link href="/entrar" className="hover:text-[#F5F8F6] transition-colors">
                  Já tenho conta
                </Link>
              </li>
              <li>
                <Link href="/registar" className="hover:text-[#F5F8F6] transition-colors">
                  Criar conta
                </Link>
              </li>
              <li>
                <Link href="/boas-vindas?replay=1" className="hover:text-[#F5F8F6] transition-colors">
                  Boas-vindas
                </Link>
              </li>
              <li>
                <Link href="/app" className="hover:text-[#F5F8F6] transition-colors">
                  Abrir aplicação
                </Link>
              </li>
              <li>
                <Link href="/seguranca" className="hover:text-[#F5F8F6] transition-colors">
                  Segurança
                </Link>
              </li>
              <li>
                <Link href="/ajuda" className="hover:text-[#F5F8F6] transition-colors">
                  Centro de ajuda
                </Link>
              </li>
              <li>
                <Link href="/contacto" className="hover:text-[#F5F8F6] transition-colors">
                  Contacto
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#F5F8F6]/55">
              Privacidade & Legal
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link href="/sobre" className="hover:text-[#F5F8F6] transition-colors">
                  Sobre a WALK
                </Link>
              </li>
              <li>
                <Link
                  href="/legal/privacidade"
                  className="hover:text-[#F5F8F6] transition-colors"
                >
                  Política de privacidade
                </Link>
              </li>
              <li>
                <Link
                  href="/legal/termos"
                  className="hover:text-[#F5F8F6] transition-colors"
                >
                  Termos de utilização
                </Link>
              </li>
              <li>
                <Link
                  href="/legal/regulamentar"
                  className="hover:text-[#F5F8F6] transition-colors"
                >
                  Informação regulamentar
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-7 border-t border-[rgba(160,255,205,0.10)] space-y-3 text-xs text-[#A1ADA7]/80 leading-relaxed">
          <p>
            <strong className="text-[#F5F8F6]/90">Nota de transparência:</strong>{" "}
            Esta instância pública e aplicacional da WALK Fintech funciona como
            ambiente de demonstração técnica integrada com dados sintéticos
            isolados. Não movimenta fundos reais, não constitui oferta bancária
            comercial nem afirma licenciamento bancário ou proteção de depósitos.
            A disponibilização futura de serviços regulados depende de
            autorização e parceiros licenciados nas jurisdições aplicáveis.
          </p>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2">
            <p>© {new Date().getFullYear()} WALK Fintech. Todos os direitos reservados.</p>
            <p className="font-mono text-[11px] text-[#A1ADA7]/70">
              EUR · USD · GBP · MZN
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
