"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";

const ARTICLES = [
  {
    category: "Contas & Demo",
    title: "Como funciona o ambiente de demonstração WALK?",
    summary:
      "Todas as operações usam dados sintéticos isolados e um ledger contabilístico real de dupla entrada. Nenhum dinheiro real é debitado ou transferido.",
  },
  {
    category: "Contas & Demo",
    title: "Qual é a diferença entre saldo contabilístico e saldo disponível?",
    summary:
      "O saldo contabilístico soma todos os lançamentos concluídos. O saldo disponível deduz temporariamente transferências pendentes até serem reconciliadas ou canceladas.",
  },
  {
    category: "Câmbio",
    title: "Porque expiram as cotações de câmbio após 60 segundos?",
    summary:
      "Para proteger o utilizador e garantir consistência, cada cotação guarda a taxa de referência, a taxa WALK, a comissão e o prazo exato. Após expirar, deves atualizar antes de confirmar.",
  },
  {
    category: "Transferências",
    title: "O que acontece se houver um timeout durante uma transferência?",
    summary:
      "A WALK nunca assume automaticamente que a transferência falhou. A operação fica em estado pendente e pode ser reconciliada com a mesma chave de idempotência para evitar envios duplicados.",
  },
  {
    category: "Cartões",
    title: "Porque não consigo ver o número completo nem o CVV do cartão?",
    summary:
      "Por segurança, a WALK nunca armazena nem exibe credenciais de cartão fictícias como se fossem utilizáveis. Emissão real e tokenização em carteiras digitais exigem um programa de emissão licenciado.",
  },
  {
    category: "Segurança",
    title: "Como posso encerrar sessões noutros dispositivos?",
    summary:
      "Na aplicação autenticada, acede a Segurança → Sessões e Dispositivos Ativos. Podes revogar uma sessão específica ou encerrar todas as outras sessões imediatamente.",
  },
];

const CATEGORIES = ["Todos", "Contas & Demo", "Câmbio", "Transferências", "Cartões", "Segurança"];

export default function AjudaPublicPage() {
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Todos");

  const filtered = ARTICLES.filter((a) => {
    const matchesCat =
      selectedCategory === "Todos" || a.category === selectedCategory;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      a.title.toLowerCase().includes(q) ||
      a.summary.toLowerCase().includes(q) ||
      a.category.toLowerCase().includes(q);
    return matchesCat && matchesQuery;
  });

  return (
    <div>
      <section className="walk-forest-grid text-white py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 text-center space-y-5">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#7CE0AA]">
            Centro de Ajuda WALK
          </p>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
            Como podemos ajudar?
          </h1>
          <div className="relative max-w-xl mx-auto pt-2">
            <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-walk-ink-muted mt-1" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Pesquisar por câmbio, idempotência, cartões, sessões..."
              aria-label="Pesquisar artigos de ajuda"
              className="h-12 w-full rounded-xl bg-white pl-12 pr-4 text-sm text-walk-ink placeholder:text-walk-ink-muted shadow-walk-md"
            />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-14 space-y-8">
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                selectedCategory === cat
                  ? "bg-walk-forest text-white"
                  : "bg-walk-surface-alt text-walk-ink-secondary hover:bg-walk-muted"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((article) => (
            <article
              key={article.title}
              className="rounded-2xl border border-walk-border bg-white p-6 shadow-walk-xs space-y-2.5"
            >
              <span className="inline-block rounded-full bg-walk-green-soft px-2.5 py-0.5 text-[11px] font-semibold text-walk-forest">
                {article.category}
              </span>
              <h2 className="text-base font-bold text-walk-ink">
                {article.title}
              </h2>
              <p className="text-sm text-walk-ink-secondary leading-relaxed">
                {article.summary}
              </p>
            </article>
          ))}
        </div>

        {filtered.length === 0 && (
          <div className="rounded-2xl border border-dashed border-walk-border-strong p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-walk-ink">
              Nenhum artigo encontrado para &ldquo;{query}&rdquo;.
            </p>
            <p className="text-xs text-walk-ink-secondary">
              Tenta outros termos ou entra em contacto com a nossa equipa.
            </p>
          </div>
        )}

        <div className="rounded-2xl bg-walk-surface-alt border border-walk-border p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-walk-ink">
              Precisas de suporte adicional?
            </h3>
            <p className="text-sm text-walk-ink-secondary mt-0.5">
              Envia-nos uma mensagem ou abre um pedido de suporte na aplicação.
            </p>
          </div>
          <Link
            href="/contacto"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-walk-green px-4 text-sm font-semibold text-white hover:bg-walk-green-hover"
          >
            Falar connosco <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
