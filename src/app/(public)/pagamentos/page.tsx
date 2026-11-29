import { CheckCircle2, Clock, RefreshCw, ShieldCheck } from "lucide-react";
import { PublicPageHero } from "@/components/public/PublicPageHero";

export const metadata = { title: "Pagamentos e Transferências" };

export default function PagamentosPublicPage() {
  return (
    <div>
      <PublicPageHero
        eyebrow="Pagamentos & Transferências"
        title="Movimenta dinheiro com"
        accent="previsibilidade e controlo."
        description="Transferências entre contas próprias, envios para beneficiários, pagamentos de serviços e agendamentos — com transparência de custos e idempotência garantida."
      />

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[
            {
              icon: ShieldCheck,
              title: "Idempotência em cada envio",
              desc: "Cada pedido de transferência inclui uma chave única validada no servidor. Cliques duplicados ou reenvios de rede nunca debitam duas vezes.",
            },
            {
              icon: Clock,
              title: "Gestão honesta de estados pendentes",
              desc: "Um timeout não é tratado automaticamente como falha. A WALK regista o estado pendente e permite reconciliar antes de repetir.",
            },
            {
              icon: CheckCircle2,
              title: "Revisão completa antes de confirmar",
              desc: "Beneficiário, conta de origem, montante, comissão explícita e impacto no saldo disponível são validados antes da confirmação final.",
            },
            {
              icon: RefreshCw,
              title: "Pagamentos de serviços e agendamentos",
              desc: "Paga referências de serviços de imediato ou agenda débitos mensais recorrentes, com cancelamento disponível enquanto agendados.",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-walk-border bg-white p-6 shadow-walk-xs flex items-start gap-4"
            >
              <div className="h-11 w-11 shrink-0 rounded-xl bg-walk-green-soft text-walk-forest flex items-center justify-center">
                <item.icon className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-walk-ink">{item.title}</h2>
                <p className="mt-1.5 text-sm text-walk-ink-secondary leading-relaxed">
                  {item.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
