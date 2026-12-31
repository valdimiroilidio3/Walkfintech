import { describe, expect, it } from "vitest";
import { buildTransactionReceiptPdf } from "@/lib/pdf/transaction-receipt";

describe("WALK Fintech — Professional PDF Receipt System", () => {
  it("generates a valid deposit PDF with DEMO banner and metadata", () => {
    const doc = buildTransactionReceiptPdf({
      type: "deposit",
      status: "Depósito confirmado",
      amountFormatted: "4.700,00 EUR",
      currency: "EUR",
      timestampFormatted: "29 nov 2026, 22:13",
      reference: "tx_a95d4ce470934648",
      details: [
        { label: "Conta de destino", value: "Conta EUR" },
        { label: "Montante adicionado", value: "4.700,00 EUR" },
        { label: "Estado", value: "Confirmado", highlight: true },
      ],
      isDemo: true,
    });

    expect(doc.getNumberOfPages()).toBe(1);
    const pdfOutput = doc.output("datauristring");
    expect(pdfOutput).toContain("data:application/pdf");
  });

  it("generates a valid transfer PDF with fees and FX details", () => {
    const doc = buildTransactionReceiptPdf({
      type: "transfer",
      status: "Transferência concluída",
      amountFormatted: "1.250,50 USD",
      currency: "USD",
      timestampFormatted: "29 nov 2026, 22:15",
      reference: "tr_9918273645",
      details: [
        { label: "Beneficiário", value: "João Silva" },
        { label: "Conta / IBAN", value: "PT50 **** **** 1234" },
        { label: "Montante enviado", value: "1.250,50 USD" },
        { label: "Comissão", value: "0,00 USD" },
        { label: "Estado", value: "Concluída", highlight: true },
      ],
      isDemo: true,
    });

    expect(doc.getNumberOfPages()).toBe(1);
  });

  it("handles multi-page pagination when many detail rows are provided", () => {
    const manyDetails = Array.from({ length: 30 }, (_, i) => ({
      label: `Detalhe ${i + 1}`,
      value: `Valor ${i + 1} · 100,00 EUR`,
    }));

    const doc = buildTransactionReceiptPdf({
      type: "transfer",
      status: "Transferência concluída",
      amountFormatted: "3.000,00 EUR",
      currency: "EUR",
      timestampFormatted: "29 nov 2026, 22:20",
      reference: "tr_multipage_001",
      details: manyDetails,
      isDemo: true,
    });

    expect(doc.getNumberOfPages()).toBeGreaterThan(1);
  });

  it("throws a clear error when required receipt data is missing", () => {
    expect(() =>
      buildTransactionReceiptPdf({
        type: "deposit",
        status: "Depósito confirmado",
        amountFormatted: "",
        currency: "EUR",
        timestampFormatted: "29 nov 2026",
        reference: "",
        details: [],
      })
    ).toThrow("Dados insuficientes");
  });
});
