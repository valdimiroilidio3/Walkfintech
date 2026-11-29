export const metadata = { title: "Política de Privacidade" };

export default function PrivacidadePage() {
  return (
    <article className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-16 space-y-6">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-walk-green">
        Legal · Privacidade
      </p>
      <h1 className="text-3xl sm:text-4xl font-extrabold text-walk-ink">
        Política de Privacidade e Retenção de Dados
      </h1>
      <p className="text-sm text-walk-ink-muted">
        Última atualização: Novembro de 2026 · Ambiente de Demonstração WALK
      </p>

      <div className="space-y-5 text-sm leading-relaxed text-walk-ink-secondary">
        <section className="space-y-2">
          <h2 className="text-lg font-bold text-walk-ink">1. Minimização de dados</h2>
          <p>
            A WALK recolhe apenas os dados estritamente necessários para operar a
            conta de demonstração (nome, e-mail, país de residência, preferências
            de moeda e registos técnicos de sessão). Não solicitamos nem armazenamos
            documentos de identificação civil ou dados bancários reais neste
            ambiente.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-walk-ink">2. Segurança e isolamento</h2>
          <p>
            As palavras-passe são armazenadas exclusivamente sob derivação
            criptográfica scrypt com salt único. Tokens de sessão são guardados
            sob hash SHA-256 em cookies HttpOnly. Cada utilizador tem acesso apenas
            aos seus próprios registos, validado no servidor.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-walk-ink">3. Consentimentos e portabilidade</h2>
          <p>
            Na área Perfil & Preferências da aplicação autenticada, podes gerir
            consentimentos de comunicações e analítica, bem como exportar os teus
            dados estruturados em formato JSON a qualquer momento.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-walk-ink">4. Retenção</h2>
          <p>
            Em ambiente de demonstração, os dados permanecem armazenados localmente
            para continuidade dos testes. Em produção financeira real, a retenção
            seguirá os prazos legais de prevenção de branqueamento de capitais e
            proteção de dados das jurisdições aplicáveis.
          </p>
        </section>
      </div>
    </article>
  );
}
