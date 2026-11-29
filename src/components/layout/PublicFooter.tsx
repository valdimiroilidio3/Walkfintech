import Link from "next/link";
import { WalkLogo } from "@/components/brand/WalkLogo";

export function PublicFooter() {
  return (
    <footer className="border-t border-walk-border bg-[#0A1411] text-white/80">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2 space-y-4">
            <WalkLogo variant="light" size="md" />
            <p className="font-serif italic text-xl text-white/95">
              Money without borders.
            </p>
            <p className="max-w-sm text-sm leading-relaxed text-white/65">
              Plataforma fintech multimoeda concebida para gerir contas em EUR,
              USD, GBP e MZN com precisão contabilística, transparência cambial e
              arquitetura de segurança desde a conceção.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-white/50">
              Plataforma
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link href="/produto" className="hover:text-white transition-colors">Produto</Link></li>
              <li><Link href="/contas" className="hover:text-white transition-colors">Contas e moedas</Link></li>
              <li><Link href="/cartoes" className="hover:text-white transition-colors">WALK Card</Link></li>
              <li><Link href="/pagamentos" className="hover:text-white transition-colors">Pagamentos e transferências</Link></li>
              <li><Link href="/viagens" className="hover:text-white transition-colors">Viagens e internacional</Link></li>
              <li><Link href="/precos" className="hover:text-white transition-colors">Preços e planos</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-white/50">
              Empresa & Suporte
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link href="/sobre" className="hover:text-white transition-colors">Sobre a WALK</Link></li>
              <li><Link href="/seguranca" className="hover:text-white transition-colors">Segurança</Link></li>
              <li><Link href="/ajuda" className="hover:text-white transition-colors">Centro de ajuda</Link></li>
              <li><Link href="/contacto" className="hover:text-white transition-colors">Contacto</Link></li>
              <li><Link href="/entrar" className="hover:text-white transition-colors">Iniciar sessão</Link></li>
              <li><Link href="/registar" className="hover:text-white transition-colors">Criar conta</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-white/50">
              Legal & Transparência
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link href="/legal/privacidade" className="hover:text-white transition-colors">Privacidade</Link></li>
              <li><Link href="/legal/termos" className="hover:text-white transition-colors">Termos de utilização</Link></li>
              <li><Link href="/legal/regulamentar" className="hover:text-white transition-colors">Informação regulamentar</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-14 pt-8 border-t border-white/10 space-y-3 text-xs text-white/50 leading-relaxed">
          <p>
            <strong className="text-white/75">Nota de transparência:</strong>{" "}
            Esta instância da plataforma WALK opera em ambiente de demonstração
            técnica integrada. As contas, taxas de referência, transferências e
            cartões apresentados utilizam dados sintéticos isolados e não
            movimentam fundos reais. A disponibilização comercial de serviços de
            pagamento, emissão de cartões e câmbio depende de licenciamento e
            integração com instituições financeiras autorizadas nas jurisdições
            aplicáveis.
          </p>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2">
            <p>© {new Date().getFullYear()} WALK Fintech. Todos os direitos reservados.</p>
            <p className="font-mono text-[11px] text-white/40">
              EUR · USD · GBP · MZN
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
