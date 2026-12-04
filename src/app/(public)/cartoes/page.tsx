import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CreditCard,
  Image as ImageIcon,
  Palette,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { PublicCardStudioPreview } from "@/components/public/PublicCardStudioPreview";
import {
  CARD_FORMAT_LIST,
  CARD_PLAN_LIST,
} from "@/lib/card-catalog";

export const metadata: Metadata = {
  title: "Cartões — Físicos, Virtuais, Descartáveis & Personalizados",
  description:
    "Cartões físicos, virtuais e virtuais descartáveis WALK: Visa ou Mastercard, débito ou crédito, planos Standard a Ultra, alteração de cores no Cartão Clássico, nomes, ícones e imagens no cartão inteiro.",
};

export default function CartoesPublicPage() {
  return (
    <div className="bg-walk-bg">
      {/* Hero + Live Interactive Studio */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-14 pb-16 space-y-10">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-walk-green/10 border border-walk-green/25 px-3 py-1 text-xs font-semibold text-walk-green-text">
            <Sparkles className="h-3.5 w-3.5" />
            Visa & Mastercard · Débito & Crédito · Personalização Completa
          </span>
          <h1 className="mt-4 text-4xl sm:text-5xl font-extrabold tracking-tight text-walk-ink">
            Cartões físicos, virtuais e descartáveis desenhados à tua medida.
          </h1>
          <p className="mt-4 text-lg text-walk-ink-secondary leading-relaxed">
            Escolhe entre polímero clássico com alteração de cores livre, cores
            exclusivas Plus e Premium (Verde Sálvia, Cinzento Ardósia, Azul
            Meia-Noite), aço inoxidável Metal, acabamento revestido a platina
            Ultra ou personaliza o cartão inteiro com nome, ícone ou imagem.
          </p>
        </div>

        <PublicCardStudioPreview />
      </section>

      {/* 3 Formats Section */}
      <section className="bg-walk-surface border-y border-walk-border py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-walk-ink">
              Três formatos para cada momento de pagamento
            </h2>
            <p className="mt-2 text-sm text-walk-ink-secondary">
              Cada cartão identifica claramente a rede (Visa ou Mastercard), a
              modalidade (Débito ou Crédito) e dispõe de controlos individuais na app.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {CARD_FORMAT_LIST.map((fmt) => {
              const Icon =
                fmt.id === "disposable"
                  ? RefreshCw
                  : fmt.id === "virtual"
                    ? Smartphone
                    : CreditCard;
              return (
                <div
                  key={fmt.id}
                  className="rounded-2xl border border-walk-border bg-walk-surface-alt p-6 space-y-3"
                >
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-walk-green/12 text-walk-green-text">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-bold text-walk-ink">{fmt.name}</h3>
                  <p className="text-sm text-walk-ink-secondary leading-relaxed">
                    {fmt.description}
                  </p>
                  <ul className="space-y-1.5 pt-1 text-xs text-walk-ink">
                    {fmt.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-2">
                        <span className="mt-1 h-1.5 w-1.5 rounded-full bg-walk-green shrink-0" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Plans & Personalization Highlights */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-walk-ink">
              Planos de conta e materiais (referência Portugal)
            </h2>
            <p className="mt-2 text-sm text-walk-ink-secondary">
              Desde o Cartão Clássico Standard até ao aço inoxidável Metal,
              platina Ultra e Edições Especiais disponíveis na app.
            </p>
          </div>
          <Link
            href="/precos"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-walk-green-text hover:underline"
          >
            Comparar todos os preços <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {CARD_PLAN_LIST.map((plan) => (
            <div
              key={plan.id}
              className={`rounded-2xl border p-6 flex flex-col justify-between ${
                plan.highlighted
                  ? "border-walk-green bg-walk-green/5 ring-1 ring-walk-green/25"
                  : "border-walk-border bg-walk-surface"
              }`}
            >
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-lg font-extrabold text-walk-ink">
                    {plan.name}
                  </h3>
                  <span className="font-mono text-sm font-bold text-walk-green-text">
                    {plan.billingLabel}
                  </span>
                </div>
                <p className="text-xs font-medium text-walk-ink-muted mt-1">
                  {plan.materialSummary}
                </p>
                <p className="mt-3 text-xs text-walk-ink-secondary leading-relaxed">
                  {plan.tagline}
                </p>
                <ul className="mt-4 space-y-2 text-xs text-walk-ink">
                  {plan.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <ShieldCheck className="h-3.5 w-3.5 text-walk-green shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href="/entrar?next=/app/cartoes"
                className="mt-6 inline-flex items-center justify-center gap-1.5 rounded-full bg-walk-ink text-white px-4 py-2.5 text-xs font-semibold hover:opacity-90 transition-opacity"
              >
                Configurar {plan.name} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ))}
        </div>

        {/* Personalization Levels Banner */}
        <div className="rounded-3xl border border-walk-border bg-walk-surface p-6 sm:p-8 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-1.5">
            <p className="text-sm font-bold text-walk-ink flex items-center gap-2">
              <Palette className="h-4 w-4 text-walk-green" />
              Cores & Cartão Clássico
            </p>
            <p className="text-xs text-walk-ink-secondary leading-relaxed">
              Altera livremente as cores do teu Cartão Clássico (Floresta, Verde
              WALK, Preto, Pérola, Azul Atlântico e Bordô) ou desbloqueia paletas
              exclusivas Plus, Premium, Metal e Ultra.
            </p>
          </div>
          <div className="space-y-1.5">
            <p className="text-sm font-bold text-walk-ink flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-walk-green" />
              Nomes & Ícones Gravados
            </p>
            <p className="text-xs text-walk-ink-secondary leading-relaxed">
              Grava o teu nome, alcunha ou frase até 24 caracteres e adiciona um
              dos 12 ícones minimalistas na posição que preferires.
            </p>
          </div>
          <div className="space-y-1.5">
            <p className="text-sm font-bold text-walk-ink flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-walk-green" />
              Imagem no Cartão Inteiro
            </p>
            <p className="text-xs text-walk-ink-secondary leading-relaxed">
              Carrega uma fotografia própria ou seleciona arte da galeria WALK
              para revestir o cartão inteiro com controlo de opacidade e contraste.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
