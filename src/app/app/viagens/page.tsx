"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Compass, CreditCard, Globe2 } from "lucide-react";
import { useAppContext } from "@/components/app/AppContext";
import { CurrencyBadge } from "@/components/brand/CurrencyBadge";
import {
  AlertBanner,
  Button,
  Card,
  StatusBadge,
} from "@/components/ui/primitives";
import { formatMinorMoney } from "@/lib/money";
import {
  SUPPORTED_CURRENCIES,
  type CardRecord,
  type CurrencyCode,
  type TransactionRecord,
} from "@/lib/types";

const DESTINATIONS: Array<{ country: string; currency: CurrencyCode }> = [
  { country: "Moçambique", currency: "MZN" },
  { country: "Reino Unido", currency: "GBP" },
  { country: "Estados Unidos", currency: "USD" },
  { country: "Zona Euro / Portugal", currency: "EUR" },
];

export default function ViagensAppPage() {
  const { user, setUser, hideBalances } = useAppContext();
  const [cards, setCards] = useState<CardRecord[]>([]);
  const [intlTxs, setIntlTxs] = useState<TransactionRecord[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [cRes, tRes] = await Promise.all([
      fetch("/api/cards"),
      fetch("/api/transactions?pageSize=40"),
    ]);
    if (cRes.ok) {
      const c = await cRes.json();
      setCards(c.cards || []);
    }
    if (tRes.ok) {
      const t = await tRes.json();
      const all: TransactionRecord[] = t.items || [];
      setIntlTxs(
        all.filter(
          (x) =>
            x.currency !== user.displayCurrency &&
            x.direction === "debit" &&
            x.status === "completed"
        )
      );
    }
  }, [user.displayCurrency]);

  useEffect(() => {
    void load();
  }, [load]);

  async function updateTravelMode(
    country: string | null,
    currency: CurrencyCode | null
  ) {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          travelModeCountry: country,
          travelModeCurrency: currency,
        }),
      });
      if (res.ok) {
        const d = await res.json();
        setUser(d.user);
        setMessage(
          country
            ? `Modo Viagem ativado para ${country} (${currency}).`
            : "Modo Viagem desativado."
        );
      }
    } finally {
      setSaving(false);
    }
  }

  async function toggleCardInternational(card: CardRecord) {
    const res = await fetch(`/api/cards/${card.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        internationalEnabled: !card.internationalEnabled,
      }),
    });
    if (res.ok) await load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-walk-ink">
            Viagens e utilização internacional
          </h1>
          <p className="text-sm text-walk-ink-secondary mt-0.5">
            Prepara os teus saldos e cartões antes de viajar entre mercados.
          </p>
        </div>

        <Link
          href="/app/cambio"
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-walk-green px-4 text-xs font-semibold text-white hover:bg-walk-green-hover"
        >
          Converter para viagem <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {message && (
        <AlertBanner tone="success" title="Preferência atualizada" description={message} />
      )}

      {/* Active Travel Mode */}
      <Card className="p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-walk-green-soft text-walk-forest flex items-center justify-center">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-walk-ink">Modo Viagem</h2>
              <p className="text-xs text-walk-ink-secondary">
                {user.travelModeCountry
                  ? `Ativo para ${user.travelModeCountry} (${user.travelModeCurrency})`
                  : "Inativo — seleciona um destino abaixo para ativar"}
              </p>
            </div>
          </div>

          {user.travelModeCountry && (
            <Button
              size="sm"
              variant="outline"
              loading={saving}
              onClick={() => void updateTravelMode(null, null)}
            >
              Desativar modo viagem
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {DESTINATIONS.map((dest) => {
            const active = user.travelModeCountry === dest.country;
            return (
              <button
                key={dest.country}
                type="button"
                disabled={saving}
                onClick={() => void updateTravelMode(dest.country, dest.currency)}
                className={`rounded-2xl border p-4 text-left flex items-center gap-3 transition-all ${
                  active
                    ? "border-walk-green bg-walk-green-soft/70"
                    : "border-walk-border bg-white hover:border-walk-border-strong"
                }`}
              >
                <CurrencyBadge currency={dest.currency} size="sm" />
                <div>
                  <p className="text-xs font-bold text-walk-ink">{dest.country}</p>
                  <p className="text-[11px] text-walk-ink-muted">{dest.currency}</p>
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Quick International Card Controls */}
        <Card className="p-6 space-y-4">
          <h2 className="text-base font-bold text-walk-ink flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-walk-green" /> Controlo
            internacional nos cartões
          </h2>
          {cards.length === 0 ? (
            <p className="text-xs text-walk-ink-muted">
              Sem cartões ativos. Cria um cartão na área WALK Card.
            </p>
          ) : (
            <ul className="divide-y divide-walk-border">
              {cards.map((card) => (
                <li
                  key={card.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-bold text-walk-ink">
                      {card.label} · •••• {card.last4}
                    </p>
                    <p className="text-xs text-walk-ink-muted">
                      Pagamentos internacionais{" "}
                      {card.internationalEnabled ? "ativos" : "bloqueados"}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant={card.internationalEnabled ? "forest" : "outline"}
                    onClick={() => void toggleCardInternational(card)}
                  >
                    {card.internationalEnabled ? "Ativo" : "Ativar"}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Foreign Currency Spend Summary */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-walk-ink flex items-center gap-2">
              <Globe2 className="h-4 w-4 text-walk-green" /> Despesas noutras moedas
            </h2>
            <StatusBadge tone="info">Fora de {user.displayCurrency}</StatusBadge>
          </div>

          {intlTxs.length === 0 ? (
            <p className="text-xs text-walk-ink-muted">
              Ainda não registaste despesas fora da tua moeda principal ({user.displayCurrency}).
            </p>
          ) : (
            <ul className="divide-y divide-walk-border text-xs">
              {intlTxs.slice(0, 6).map((tx) => (
                <li
                  key={tx.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CurrencyBadge currency={tx.currency} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate font-bold text-walk-ink">{tx.title}</p>
                      <p className="truncate text-walk-ink-muted">
                        {tx.counterpartyName}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono font-bold tabular-nums text-walk-ink shrink-0">
                    {formatMinorMoney(-tx.amountMinor, tx.currency, {
                      masked: hideBalances,
                    })}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <p className="text-[11px] text-walk-ink-muted pt-2 border-t border-walk-border">
            Moedas suportadas: {SUPPORTED_CURRENCIES.join(", ")}.
          </p>
        </Card>
      </div>
    </div>
  );
}
