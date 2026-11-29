import {
  Database,
  FileSearch,
  KeyRound,
  Lock,
  Server,
  ShieldAlert,
} from "lucide-react";
import { PublicPageHero } from "@/components/public/PublicPageHero";

export const metadata = { title: "Segurança" };

export default function SegurancaPublicPage() {
  return (
    <div>
      <PublicPageHero
        eyebrow="Segurança & Privacidade"
        title="Arquitetura defensiva"
        accent="desde a primeira linha."
        description="A segurança na WALK está integrada no modelo de dados, nas sessões do servidor e no motor contabilístico — nunca apenas em camadas visuais."
      />

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            {
              icon: Lock,
              title: "Autenticação & Sessões",
              desc: "Palavras-passe protegidas com scrypt e salt único; tokens de sessão em cookies HttpOnly armazenados em hash SHA-256 e revogáveis por dispositivo.",
            },
            {
              icon: KeyRound,
              title: "Passkeys / WebAuthn",
              desc: "Registo real de credenciais WebAuthn quando suportado pelo navegador/dispositivo, com desafio criptográfico gerado no servidor.",
            },
            {
              icon: Server,
              title: "Autorização & Anti-Abuso",
              desc: "Isolamento rigoroso de dados por utilizador no servidor, verificação de origem CSRF, validação Zod em todas as APIs e rate limiting.",
            },
            {
              icon: Database,
              title: "Integridade Contabilística & RLS",
              desc: "Transações atómicas com dupla entrada (soma zero por operação) e esquema PostgreSQL/Supabase pronto com Row Level Security.",
            },
            {
              icon: FileSearch,
              title: "Auditoria Sem Fugas",
              desc: "Eventos de segurança e auditoria registados no servidor sem nunca expor senhas, tokens, números completos de cartão ou segredos.",
            },
            {
              icon: ShieldAlert,
              title: "Transparência Regulamentar",
              desc: "Não declaramos conformidade certificada PCI DSS, PSD2 ou RGPD sem auditoria externa. A emissão real depende de parceiros licenciados.",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-walk-border bg-white p-6 shadow-walk-xs"
            >
              <div className="h-10 w-10 rounded-xl bg-walk-green-soft text-walk-forest flex items-center justify-center">
                <item.icon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-base font-bold text-walk-ink">
                {item.title}
              </h2>
              <p className="mt-2 text-sm text-walk-ink-secondary leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
