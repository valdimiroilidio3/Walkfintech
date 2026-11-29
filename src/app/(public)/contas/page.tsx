import { CurrencyBadge } from "@/components/brand/CurrencyBadge";
import { PublicFxSimulator } from "@/components/public/PublicFxSimulator";
import { PublicPageHero } from "@/components/public/PublicPageHero";
import { CURRENCY_META, SUPPORTED_CURRENCIES } from "@/lib/types";

export const metadata = { title: "Contas e Moedas" };

export default function ContasPublicPage() {
  return (
    <div>
      <PublicPageHero
        eyebrow="Contas & Moedas"
        title="Quatro moedas nucleares,"
        accent="preparadas para escalar."
        description="A visão inicial da WALK cobre EUR, USD, GBP e MZN com contas independentes, referências separadas e motor de conversão construído em precisão inteira."
      />

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <div className="lg:col-span-7 space-y-6">
          <h2 className="text-2xl sm:text-3xl font-bold text-walk-ink">
            Moedas ativas na arquitetura inicial
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {SUPPORTED_CURRENCIES.map((code) => {
              const meta = CURRENCY_META[code];
              return (
                <div
                  key={code}
                  className="rounded-2xl border border-walk-border bg-white p-5 shadow-walk-xs space-y-3"
                >
                  <div className="flex items-center gap-3">
                    <CurrencyBadge currency={code} size="md" />
                    <div>
                      <p className="text-base font-bold text-walk-ink">
                        {meta.code} · {meta.name}
                      </p>
                      <p className="text-xs text-walk-ink-muted">
                        {meta.regionLabel}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-walk-ink-secondary leading-relaxed">
                    Unidade mínima inteira (2 casas decimais, símbolo {meta.symbol}).
                    Suporta histórico dedicado, conversão e valorização agregada.
                  </p>
                </div>
              );
            })}
          </div>

          <div className="rounded-2xl border border-walk-border bg-walk-surface-alt p-6 space-y-2">
            <h3 className="text-base font-bold text-walk-ink">
              Extensibilidade futura sem promessas prematuras
            </h3>
            <p className="text-sm text-walk-ink-secondary leading-relaxed">
              O modelo de dados e o motor FX suportam a introdução de novas divisas
              (como BRL, ZAR, CHF ou AOA) mediante configuração de provedores de
              liquidez e parceiros de liquidação locais — mas a WALK só anuncia
              suporte operacional após validação técnica e regulatória.
            </p>
          </div>
        </div>

        <div className="lg:col-span-5">
          <PublicFxSimulator />
        </div>
      </section>
    </div>
  );
}
