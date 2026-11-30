"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Plus, Send, Star, Trash2, Users } from "lucide-react";
import { CurrencyBadge } from "@/components/brand/CurrencyBadge";
import {
  AlertBanner,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
} from "@/components/ui/primitives";
import { getInitials } from "@/lib/utils";
import {
  SUPPORTED_CURRENCIES,
  type BeneficiaryRecord,
  type CurrencyCode,
} from "@/lib/types";

export default function BeneficiariosPage() {
  const [list, setList] = useState<BeneficiaryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const h = new URLSearchParams(window.location.search).get("highlight")?.trim();
    if (h) setHighlightedId(h);
  }, []);

  const [name, setName] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountIdentifier, setAccountIdentifier] = useState("");
  const [currency, setCurrency] = useState<CurrencyCode>("EUR");
  const [country, setCountry] = useState("Portugal");
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/beneficiaries");
      if (res.ok) {
        const d = await res.json();
        setList(d.beneficiaries || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/beneficiaries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          bankName,
          accountIdentifier,
          currency,
          country,
          email,
          isFavorite: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao guardar beneficiário.");
      setModalOpen(false);
      setName("");
      setBankName("");
      setAccountIdentifier("");
      setEmail("");
      await loadList();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao criar.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleFavorite(id: string) {
    const res = await fetch(`/api/beneficiaries/${id}`, { method: "PATCH" });
    if (res.ok) await loadList();
  }

  async function removeBeneficiary(id: string) {
    const res = await fetch(`/api/beneficiaries/${id}`, { method: "DELETE" });
    if (res.ok) await loadList();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-walk-ink">
            Beneficiários
          </h1>
          <p className="text-sm text-walk-ink-secondary mt-0.5">
            Contactos bancários frequentes para transferências em EUR, USD, GBP e MZN.
          </p>
        </div>

        <Button onClick={() => setModalOpen(true)} size="sm">
          <Plus className="h-4 w-4" /> Adicionar beneficiário
        </Button>
      </div>

      {!loading && list.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="Nenhum beneficiário guardado"
          description="Adiciona contactos frequentes para agilizar transferências nacionais e internacionais."
          action={
            <Button size="sm" onClick={() => setModalOpen(true)}>
              <Plus className="h-4 w-4" /> Criar primeiro beneficiário
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {list.map((ben) => (
            <Card
              key={ben.id}
              className={`p-5 flex flex-col justify-between gap-4 transition-all ${
                highlightedId === ben.id
                  ? "ring-2 ring-walk-green border-walk-green bg-walk-green-soft/20"
                  : ""
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="h-11 w-11 shrink-0 rounded-full bg-walk-green-soft text-walk-green-text font-bold text-sm flex items-center justify-center">
                    {getInitials(ben.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-walk-ink">
                      {ben.name}
                    </p>
                    <p className="truncate text-xs text-walk-ink-secondary">
                      {ben.bankName} · {ben.country}
                    </p>
                    <p className="truncate text-[11px] font-mono text-walk-ink-muted mt-0.5">
                      {ben.accountIdentifier}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <CurrencyBadge currency={ben.currency} size="sm" />
                  <button
                    type="button"
                    onClick={() => void toggleFavorite(ben.id)}
                    aria-label="Alternar favorito"
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green ${
                      ben.isFavorite
                        ? "text-amber-500 hover:bg-walk-muted/60"
                        : "text-walk-ink-muted hover:bg-walk-muted/60 hover:text-walk-ink"
                    }`}
                  >
                    <Star
                      className="h-4 w-4"
                      fill={ben.isFavorite ? "currentColor" : "none"}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => void removeBeneficiary(ben.id)}
                    aria-label="Remover beneficiário"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-walk-ink-muted hover:bg-walk-danger-bg hover:text-walk-danger transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-danger"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-walk-border flex items-center justify-between">
                <span className="text-xs text-walk-ink-muted">
                  Moeda preferencial: <strong className="text-walk-ink">{ben.currency}</strong>
                </span>
                <Link
                  href={`/app/transferencias?beneficiaryId=${ben.id}`}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-walk-green hover:underline"
                >
                  <Send className="h-3.5 w-3.5" /> Transferir
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Novo beneficiário"
        description="Introduz dados fictícios ou de demonstração — não introduzas IBANs sensíveis reais."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {error && <AlertBanner tone="danger" title="Erro" description={error} />}
          <Input
            label="Nome do beneficiário"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex. Carlos Mendes"
          />
          <Input
            label="Instituição bancária"
            required
            value={bankName}
            onChange={(e) => setBankName(e.target.value)}
            placeholder="Ex. Banco Demo PT"
          />
          <Input
            label="IBAN / Identificador de conta"
            required
            value={accountIdentifier}
            onChange={(e) => setAccountIdentifier(e.target.value)}
            placeholder="Ex. PT50000201231234567890154"
          />
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary">
                Moeda
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="w-full h-11 rounded-xl border border-walk-border-strong bg-walk-surface-elevated px-3 text-sm text-walk-ink focus:border-walk-green focus:outline-none"
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <Input
              label="País"
              required
              value={country}
              onChange={(e) => setCountry(e.target.value)}
            />
          </div>
          <Input
            label="E-mail (opcional)"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="beneficiario@demo.walk"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" loading={saving}>
              Guardar beneficiário
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
