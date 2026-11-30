"use client";

import { CheckCircle2, FileText, Info } from "lucide-react";
import { WalkCard } from "@/components/cards/WalkCard";
import { Button, Modal, StatusBadge } from "@/components/ui/primitives";
import { buildStudioDesignSummary } from "@/lib/card-studio";
import { formatMinorMoney } from "@/lib/money";
import type {
  CardPaymentReceipt,
  CardRecord,
  CardStudioDesign,
  CurrencyCode,
} from "@/lib/types";

export interface CardDesignReviewModalProps {
  open: boolean;
  mode: "saved" | "draft";
  card: CardRecord;
  currency?: CurrencyCode;
  design: CardStudioDesign;
  receipt: CardPaymentReceipt | null;
  onContinueEditing: () => void;
  onReturnToCards: () => void;
}

export function CardDesignReviewModal({
  open,
  mode,
  card,
  currency,
  design,
  receipt,
  onContinueEditing,
  onReturnToCards,
}: CardDesignReviewModalProps) {
  const summaryItems = buildStudioDesignSummary(design);
  const isFinal = mode === "saved";

  return (
    <Modal
      open={open}
      onClose={onContinueEditing}
      title={
        isFinal
          ? "Design visual guardado"
          : "Rascunho de personalização guardado"
      }
      description={
        isFinal
          ? "A personalização visual foi associada ao teu cartão e já está visível na área de Cartões."
          : "O teu rascunho foi guardado com segurança na tua conta para retomar mais tarde."
      }
    >
      <div
        data-testid="card-design-review-summary"
        data-review-mode={mode}
        className="space-y-5"
      >
        {/* Status Distinction Pill */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-walk-border bg-walk-surface-alt px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-walk-ink">
            {isFinal ? (
              <CheckCircle2
                className="h-4 w-4 text-walk-green-text shrink-0"
                aria-hidden="true"
              />
            ) : (
              <FileText
                className="h-4 w-4 text-walk-info shrink-0"
                aria-hidden="true"
              />
            )}
            <span>
              {isFinal
                ? "Design pronto e aplicado ao cartão"
                : "Rascunho guardado (ainda não aplicado ao cartão)"}
            </span>
          </div>
          <StatusBadge tone={isFinal ? "success" : "info"}>
            {isFinal ? "Design guardado" : "Rascunho"}
          </StatusBadge>
        </div>

        {/* Faithful Saved Card Preview */}
        <div className="rounded-2xl bg-[#0A0F0D] p-4 sm:p-5 border border-white/10">
          <WalkCard
            tier={card.tier}
            material={design.material}
            accent={card.accent}
            holderName={card.holderName}
            last4={card.last4}
            expiryDisplay={card.expiryDisplay}
            label={card.label}
            status={card.status}
            currency={currency}
            kind={card.kind}
            network={design.network}
            cardFunction={design.cardFunction}
            planTier={design.planTier}
            colorPreset={design.colorPreset}
            studioDesign={design}
            interactive={false}
            minimalFace
            compact
          />
        </div>

        {/* Summary Breakdown */}
        <dl className="divide-y divide-walk-border rounded-2xl border border-walk-border bg-walk-surface">
          {summaryItems.map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
            >
              <dt className="text-walk-ink-secondary">{item.label}</dt>
              <dd className="font-semibold text-walk-ink text-right truncate">
                {item.value}
              </dd>
            </div>
          ))}
          {isFinal && (
            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
              <dt className="text-walk-ink-secondary">Débito aplicado</dt>
              <dd className="font-mono font-semibold text-walk-ink tabular-nums">
                {receipt && receipt.chargedMinor > 0
                  ? `${formatMinorMoney(receipt.chargedMinor, receipt.currency)} (${receipt.reference})`
                  : "Sem custo adicional"}
              </dd>
            </div>
          )}
        </dl>

        {/* Honest Scope Note */}
        <div className="rounded-xl border border-walk-border bg-walk-info-bg/50 px-3.5 py-2.5 flex items-start gap-2.5 text-[11.5px] text-walk-ink-secondary leading-relaxed">
          <Info
            className="h-4 w-4 text-walk-info shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <p>
            <strong className="text-walk-ink">
              Personalização visual em ambiente de demonstração:
            </strong>{" "}
            {isFinal
              ? "o design visual foi guardado no teu cartão WALK. A encomenda industrial, gravação física e aprovação por emissor bancário regulado não são executadas neste ambiente."
              : "o rascunho não altera o cartão ativo nem debita quaisquer valores até escolheres «Guardar design»."}
          </p>
        </div>

        {/* Actions */}
        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-1">
          <Button type="button" variant="outline" onClick={onContinueEditing}>
            Continuar a editar
          </Button>
          <Button type="button" onClick={onReturnToCards}>
            Voltar aos Cartões
          </Button>
        </div>
      </div>
    </Modal>
  );
}
