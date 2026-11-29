export const metadata = { title: "Termos de Utilização" };

export default function TermosPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-16 space-y-6">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-walk-green">
        Legal · Termos
      </p>
      <h1 className="text-3xl sm:text-4xl font-extrabold text-walk-ink">
        Termos de Utilização da Plataforma WALK
      </h1>
      <p className="text-sm text-walk-ink-muted">
        Última atualização: Novembro de 2026 · Versão de Demonstração Integrada
      </p>

      <div className="space-y-5 text-sm leading-relaxed text-walk-ink-secondary">
        <section className="space-y-2">
          <h2 className="text-lg font-bold text-walk-ink">1. Natureza do serviço</h2>
          <p>
            Esta aplicação disponibiliza uma demonstração técnica e funcional da
            plataforma WALK. Todas as contas, saldos, transferências, conversões
            cambiais e cartões operam em ambiente sintético isolado e não
            constituem serviços bancários, de pagamento ou de moeda eletrónica
            efetivos.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-walk-ink">2. Utilização aceitável</h2>
          <p>
            O utilizador compromete-se a não introduzir dados reais de cartões de
            pagamento, credenciais bancárias externas ou documentos sensíveis neste
            ambiente de teste.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-walk-ink">3. Propriedade intelectual</h2>
          <p>
            A marca WALK, a identidade visual, os componentes e o software da
            plataforma são protegidos nos termos legais aplicáveis.
          </p>
        </section>
      </div>
    </article>
  );
}
