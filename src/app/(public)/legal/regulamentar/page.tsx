export const metadata = { title: "Informação Regulamentar" };

export default function RegulamentarPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-16 space-y-6">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-walk-green">
        Legal · Transparência Regulamentar
      </p>
      <h1 className="text-3xl sm:text-4xl font-extrabold text-walk-ink">
        Informação Regulamentar e Prontidão Operacional
      </h1>

      <div className="space-y-5 text-sm leading-relaxed text-walk-ink-secondary">
        <div className="rounded-2xl border border-amber-500/30 bg-walk-warning-bg p-5 text-amber-950">
          <p className="font-bold">Aviso explícito de estado operacional</p>
          <p className="mt-1">
            A WALK não presta serviços financeiros regulados através desta
            instância de demonstração. Não afirmamos conformidade certificada com
            PCI DSS, PSD2, RGPD ou licenças bancárias/EMI sem auditoria formal e
            autorização das autoridades competentes.
          </p>
        </div>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-walk-ink">
            Requisitos para entrada em produção financeira
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              Licenciamento próprio (Instituição de Moeda Eletrónica / Instituição
              de Pagamento) ou parceria regulada com instituição financeira
              autorizada na UE, Reino Unido, EUA e Moçambique (Banco de Moçambique).
            </li>
            <li>
              Integração de prestadores certificados de KYC/AML, monitorização de
              sanções e screening transacional antes de verificar identidades.
            </li>
            <li>
              Integração com processadores/emissores de cartões certificados PCI
              DSS para emissão física, virtual e tokenização Apple Pay / Google Pay.
            </li>
            <li>
              Fornecedores de liquidez FX regulados e reconciliação contabilística
              diária automatizada com contas salvaguardadas (safeguarding accounts).
            </li>
          </ul>
        </section>
      </div>
    </article>
  );
}
