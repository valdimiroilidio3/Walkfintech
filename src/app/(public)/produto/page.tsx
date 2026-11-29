import {
  ArrowLeftRight,
  BarChart3,
  CreditCard,
  FileSpreadsheet,
  Globe2,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { PublicPageHero } from "@/components/public/PublicPageHero";

export const metadata = { title: "Produto" };

const MODULES = [
  {
    icon: Wallet,
    title: "Contas & Saldos Multimoeda",
    status: "Implementado (Modo Demo)",
    desc: "Contas separadas em EUR, USD, GBP e MZN com saldo derivado exclusivamente de lançamentos equilibrados no ledger contabilístico.",
  },
  {
    icon: ArrowLeftRight,
    title: "Câmbio Transparente",
    status: "Implementado (Feed Sintético)",
    desc: "Cotações com validade de 60 segundos, separação entre taxa de referência, taxa WALK e comissão, e execução atómica protegida por idempotência.",
  },
  {
    icon: Globe2,
    title: "Transferências & Beneficiários",
    status: "Implementado (Modo Demo)",
    desc: "Transferências entre contas próprias e para beneficiários, gestão de limites diários, reconciliação de operações pendentes e recibos.",
  },
  {
    icon: CreditCard,
    title: "WALK Card",
    status: "Implementado (Conceito Configurável)",
    desc: "Configurador interativo 3D, cartões virtuais, congelamento imediato, controlo de canais (online, internacional, contactless, ATM) e limites.",
  },
  {
    icon: BarChart3,
    title: "Orçamentos & Estatísticas",
    status: "Implementado",
    desc: "Categorização de despesas, limites mensais por categoria com desdobramento dos movimentos exatos, evolução do saldo e fluxo de caixa.",
  },
  {
    icon: FileSpreadsheet,
    title: "Movimentos & Exportação",
    status: "Implementado",
    desc: "Pesquisa, filtros combinados por data/moeda/categoria/montante, detalhe contabilístico por operação e exportação de extratos em CSV e JSON.",
  },
  {
    icon: ShieldCheck,
    title: "Segurança & Dispositivos",
    status: "Implementado",
    desc: "Sessões HttpOnly revogáveis, preparação WebAuthn/Passkeys, auditoria de ações críticas e proteção contra CSRF e abuso de endpoints.",
  },
];

export default function ProdutoPage() {
  return (
    <div>
      <PublicPageHero
        eyebrow="Plataforma WALK"
        title="Uma arquitetura financeira integrada"
        accent="de ponta a ponta."
        description="Concebida com foco mobile-first e rigor desktop, a WALK reúne contas multimoeda, câmbio, transferências, cartões e gestão financeira num ecossistema coeso e transparente."
      />

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {MODULES.map((m) => (
            <div
              key={m.title}
              className="rounded-2xl border border-walk-border bg-white p-6 shadow-walk-xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div className="h-10 w-10 rounded-xl bg-walk-green-soft text-walk-forest flex items-center justify-center">
                    <m.icon className="h-5 w-5" />
                  </div>
                  <span className="rounded-full bg-walk-surface-alt border border-walk-border px-2.5 py-0.5 text-[11px] font-semibold text-walk-ink-secondary">
                    {m.status}
                  </span>
                </div>
                <h2 className="mt-5 text-lg font-bold text-walk-ink">{m.title}</h2>
                <p className="mt-2 text-sm text-walk-ink-secondary leading-relaxed">
                  {m.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
