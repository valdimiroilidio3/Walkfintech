"use client";

import { useState, type FormEvent } from "react";
import { Mail, MapPin, ShieldCheck } from "lucide-react";
import { AlertBanner, Button, Input } from "@/components/ui/primitives";

export default function ContactoPublicPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState("Produto & Demonstração");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successId, setSuccessId] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccessId(null);

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, topic, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Não foi possível enviar a mensagem.");
      } else {
        setSuccessId(data.id);
        setName("");
        setEmail("");
        setMessage("");
      }
    } catch {
      setError("Erro de comunicação com o servidor.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <section className="walk-forest-grid text-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#7CE0AA]">
            Contacto
          </p>
          <h1 className="mt-2 text-3xl sm:text-5xl font-extrabold tracking-tight">
            Fala com a equipa WALK.
          </h1>
          <p className="mt-3 max-w-xl text-base text-white/75">
            Questões sobre produto, parcerias financeiras, segurança ou feedback
            técnico. Todas as mensagens são validadas e registadas no servidor.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-walk-border bg-white p-6 space-y-5 shadow-walk-xs">
            <div className="flex items-start gap-3.5">
              <Mail className="h-5 w-5 text-walk-green shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-walk-ink">Canais digitais</p>
                <p className="text-sm text-walk-ink-secondary">
                  suporte@walk.fintech (endereço conceptual)
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <MapPin className="h-5 w-5 text-walk-green shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-walk-ink">Mercados de foco</p>
                <p className="text-sm text-walk-ink-secondary">
                  Europa (EUR), Moçambique (MZN), Reino Unido (GBP) e EUA (USD).
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <ShieldCheck className="h-5 w-5 text-walk-green shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-walk-ink">
                  Privacidade no contacto
                </p>
                <p className="text-xs text-walk-ink-secondary leading-relaxed">
                  Nunca envies palavras-passe, dados bancários reais ou documentos
                  de identificação através de formulários públicos.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-walk-border bg-white p-6 sm:p-8 shadow-walk-xs space-y-5"
          >
            <h2 className="text-xl font-bold text-walk-ink">Enviar mensagem</h2>

            {error && (
              <AlertBanner tone="danger" title="Erro no envio" description={error} />
            )}
            {successId && (
              <AlertBanner
                tone="success"
                title="Mensagem registada com sucesso"
                description={`Referência de registo: ${successId}. Obrigado pelo contacto.`}
              />
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Nome completo"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="Ex. Maria Santos"
              />
              <Input
                label="E-mail"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="nome@exemplo.com"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="contact-topic"
                className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary"
              >
                Tópico
              </label>
              <select
                id="contact-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full h-11 rounded-xl border border-walk-border-strong bg-white px-3.5 text-sm text-walk-ink"
              >
                <option>Produto & Demonstração</option>
                <option>Parcerias Bancárias / Emissão</option>
                <option>Segurança & Privacidade</option>
                <option>Suporte Técnico</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="contact-message"
                className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary"
              >
                Mensagem
              </label>
              <textarea
                id="contact-message"
                rows={5}
                required
                minLength={10}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Descreve a tua questão ou proposta..."
                className="w-full rounded-xl border border-walk-border-strong bg-white p-3.5 text-sm text-walk-ink placeholder:text-walk-ink-muted focus:border-walk-green"
              />
            </div>

            <Button type="submit" loading={loading}>
              Enviar mensagem
            </Button>
          </form>
        </div>
      </section>
    </div>
  );
}
