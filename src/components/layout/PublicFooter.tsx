import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { WalkLogo } from "@/components/brand/WalkLogo";

export function PublicFooter() {
  return (
    <footer className="border-t border-[#182B24] bg-[#0A1411] text-white/80">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2 space-y-4">
            <WalkLogo variant="light" size="md" />
            <p className="text-lg font-semibold tracking-tight text-white">
              O teu dinheiro. À tua maneira.
            </p>
            <p className="max-w-sm text-sm leading-relaxed text-white/65">
              Plataforma fintech multimoeda para gerir contas em EUR, USD, GBP e
              MZN, cartões configuráveis, câmbio transparente e movimentos com
              precisão contabilística de dupla entrada.
            </p>
            <div className="pt-1 flex flex-wrap gap-2.5">
              <Link
                href="/registar"
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#008542] px-4 text-xs font-semibold text-white hover:bg-[#006E36] transition-colors"
              >
                Abrir conta
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/entrar?demo=1"
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 text-xs font-semibold text-white hover:bg-white/10 transition-colors"
              >
                Explorar conta demo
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
                  Iniciar sessão
                </Link>
              </li>
              <li>
                <Link href="/registar" className="hover:text-white transition-colors">
                  Abrir conta
                </Link>
              </li>
              <li>
                <Link href="/app" className="hover:text-white transition-colors">
                  Aceder à aplicação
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

        <div className="mt-14 pt-8 border-t border-white/10 space-y-3 text-xs text-white/55 leading-relaxed">
          <p>
            <strong className="text-white/80">Nota de transparência:</strong>{" "}
            Esta instância pública e aplicacional da WALK Fintech funciona como
            ambiente de demonstração técnica integrada com dados sintéticos
            isolados. Não movimenta fundos reais, não constitui oferta bancária
            comercial nem afirma licenciamento bancário ou proteção de depósitos.
            A disponibilização futura de serviços regulados depende de
            autorização e parceiros licenciados nas jurisdições aplicáveis.
          </p>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2">
            <p>© {new Date().getFullYear()} WALK Fintech. Todos os direitos reservados.</p>
            <p className="font-mono text-[11px] text-white/45">
              EUR · USD · GBP · MZN
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
