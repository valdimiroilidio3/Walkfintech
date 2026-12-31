"use client";

import Link from "next/link";
import { ArrowLeft, Check, Download, HelpCircle, Share2 } from "lucide-react";
import { useState } from "react";
import { downloadTransactionReceiptPdf } from "@/lib/pdf/transaction-receipt";

export interface TransactionDetailRow {
  label: string;
  value: string;
  highlight?: boolean;
}

export interface TransactionSuccessProps {
  type: "transfer" | "deposit";
  amountFormatted: string;
  timestampFormatted: string;
  reference: string;
  details: TransactionDetailRow[];
  backHref?: string;
  homeHref?: string;
  testId?: string;
}

export function TransactionSuccess({
  type,
  amountFormatted,
  timestampFormatted,
  reference,
  details,
  backHref = "/app",
  homeHref = "/app",
  testId = "transaction-success-screen",
}: TransactionSuccessProps) {
  const [copied, setCopied] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const title =
    type === "transfer" ? "Transferência concluída" : "Depósito confirmado";

  async function handleShare() {
    const summary = [
      `WALK Fintech — ${title}`,
      `Valor: ${amountFormatted}`,
      `Data: ${timestampFormatted}`,
      `Referência: ${reference}`,
      ...details.map((d) => `${d.label}: ${d.value}`),
    ].join("\n");

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `Comprovativo WALK — ${title}`,
          text: summary,
        });
        return;
      } catch {
        // Fallback to clipboard if user cancels or share fails
      }
    }

    if (typeof navigator !== "undefined" && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(summary);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      } catch {
        // Ignore clipboard errors
      }
    }
  }

  function handleDownloadPdf() {
    setPdfError(null);
    try {
      downloadTransactionReceiptPdf({
        type,
        status: title,
        amountFormatted,
        currency: amountFormatted.split(" ").pop() || "EUR",
        timestampFormatted,
        reference,
        details,
        isDemo: true,
      });
    } catch {
      setPdfError("Não foi possível gerar o comprovativo PDF. Tente novamente.");
    }
  }

  return (
    <div
      data-testid={testId}
      className="min-h-[calc(100dvh-4rem)] w-full bg-[#F7F8FA] px-5 py-6 pb-safe flex flex-col items-center justify-start md:justify-center"
    >
      <div className="w-full max-w-[520px] md:rounded-3xl md:bg-white md:border md:border-[#E2E8F0] md:shadow-[0_8px_30px_rgba(17,19,24,0.04)] md:p-7">
        {/* A. Cabeçalho */}
        <header className="flex items-center justify-between gap-3 pb-5">
          <Link
            href={backHref}
            aria-label="Voltar"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white border border-[#E2E8F0] text-[#111318] hover:bg-[#F1F5F9] transition-colors"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
          <h1 className="text-sm font-semibold text-[#111318] tracking-tight">
            Comprovativo da transação
          </h1>
          <Link
            href="/app/ajuda"
            aria-label="Ajuda e suporte"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white border border-[#E2E8F0] text-[#737985] hover:text-[#111318] hover:bg-[#F1F5F9] transition-colors"
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
          </Link>
        </header>

        {/* B. Estado da transação */}
        <section className="flex flex-col items-center text-center pt-2 pb-6">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#DCFCE7] text-[#22C55E] animate-[scaleIn_0.28s_ease-out]">
            <Check className="h-7 w-7 stroke-[2.5]" aria-hidden="true" />
          </div>
          <p className="mt-3.5 text-sm font-semibold text-[#111318]">{title}</p>
          <p className="mt-1.5 font-mono text-[2rem] font-bold leading-tight tracking-tight text-[#111318] tabular-nums">
            {amountFormatted}
          </p>
          <p className="mt-1.5 text-xs text-[#737985]">{timestampFormatted}</p>
          <p className="mt-0.5 font-mono text-[11px] text-[#737985]">
            Ref: {reference}
          </p>
        </section>

        {/* C. Detalhes da transação */}
        <section
          aria-label="Detalhes da transação"
          className="rounded-2xl bg-white border border-[#E2E8F0] divide-y divide-[#E2E8F0]"
        >
          {details.map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between gap-4 px-4 py-3.5 text-xs"
            >
              <span className="text-[#737985] font-medium">{row.label}</span>
              <span
                className={`text-right font-semibold tabular-nums ${
                  row.highlight ? "text-[#22C55E]" : "text-[#111318]"
                }`}
              >
                {row.value}
              </span>
            </div>
          ))}
        </section>

        {/* D. Ações inferiores */}
        <div className="mt-6 flex flex-col gap-2.5 print:hidden">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#111318] hover:bg-[#F1F5F9] transition-colors"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              {copied ? "Comprovativo copiado" : "Partilhar comprovativo"}
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-[#111318] px-4 text-sm font-semibold text-white hover:bg-[#1E242E] transition-colors"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Descarregar PDF
            </button>
          </div>
          {pdfError && (
            <p className="text-center text-xs font-medium text-rose-600" role="alert">
              {pdfError}
            </p>
          )}
          <Link
            href={homeHref}
            className="mt-1 inline-flex h-10 items-center justify-center text-xs font-semibold text-[#737985] hover:text-[#111318] transition-colors"
          >
            Voltar ao início
          </Link>
        </div>
      </div>
    </div>
  );
}
