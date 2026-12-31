import { jsPDF } from "jspdf";

export interface ReceiptDetailItem {
  label: string;
  value: string;
  highlight?: boolean;
}

export interface TransactionReceiptPdfInput {
  type: "transfer" | "deposit";
  status: string;
  amountFormatted: string;
  currency: string;
  timestampFormatted: string;
  reference: string;
  details: ReceiptDetailItem[];
  isDemo?: boolean;
  issuedAtFormatted?: string;
}

export function buildTransactionReceiptPdf(
  input: TransactionReceiptPdfInput
): jsPDF {
  if (!input.reference || !input.amountFormatted) {
    throw new Error("Dados insuficientes para gerar o comprovativo PDF.");
  }

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 20;
  const contentWidth = pageWidth - marginX * 2;
  const isDemo = input.isDemo !== false;
  const issuedAt =
    input.issuedAtFormatted ??
    new Intl.DateTimeFormat("pt-PT", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date());

  const docTitle =
    input.type === "transfer"
      ? "Comprovativo de transferência"
      : "Comprovativo de depósito";

  doc.setProperties({
    title: `WALK Fintech — ${docTitle}`,
    subject: `Comprovativo ${input.reference}`,
    creator: "WALK Fintech",
  });

  const drawHeader = () => {
    // Top neon-green accent bar
    doc.setFillColor(0, 232, 120);
    doc.rect(0, 0, pageWidth, 2.5, "F");

    // Brand & Document Title
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.setTextColor(17, 19, 24);
    doc.text("WALK", marginX, 18);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(115, 121, 133);
    doc.text(docTitle, pageWidth - marginX, 18, { align: "right" });

    // Subtle divider
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(marginX, 23, pageWidth - marginX, 23);
  };

  drawHeader();

  let y = 32;

  // DEMO disclaimer banner
  if (isDemo) {
    doc.setFillColor(247, 248, 250);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(marginX, y, contentWidth, 9, 2, 2, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(115, 121, 133);
    doc.text(
      "DEMONSTRAÇÃO — SEM VALOR COMPROVATIVO BANCÁRIO",
      pageWidth / 2,
      y + 5.8,
      { align: "center" }
    );
    y += 16;
  }

  // Operation Status & Amount
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(34, 197, 94);
  doc.text(input.status.toUpperCase(), marginX, y);
  y += 8;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(17, 19, 24);
  doc.text(input.amountFormatted, marginX, y);
  y += 7;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(115, 121, 133);
  doc.text(
    `${input.timestampFormatted}  ·  Ref: ${input.reference}`,
    marginX,
    y
  );
  y += 10;

  // Details Section Header
  doc.setDrawColor(226, 232, 240);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 8;

  // Details Rows with automatic pagination
  for (const row of input.details) {
    if (y > pageHeight - 30) {
      doc.addPage();
      drawHeader();
      y = 32;
    }

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(115, 121, 133);
    doc.text(row.label, marginX, y);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    if (row.highlight) {
      doc.setTextColor(34, 197, 94);
    } else {
      doc.setTextColor(17, 19, 24);
    }
    doc.text(row.value, pageWidth - marginX, y, { align: "right" });

    y += 4;
    doc.setDrawColor(241, 245, 249);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 7;
  }

  // Consistent Footer on all pages
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    const footerY = pageHeight - 14;
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, footerY - 5, pageWidth - marginX, footerY - 5);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(115, 121, 133);
    doc.text(
      `Ref: ${input.reference}  ·  Emitido em ${issuedAt}`,
      marginX,
      footerY
    );
    doc.text(`Página ${i} de ${totalPages}`, pageWidth - marginX, footerY, {
      align: "right",
    });
  }

  return doc;
}

export function downloadTransactionReceiptPdf(
  input: TransactionReceiptPdfInput
): void {
  const doc = buildTransactionReceiptPdf(input);
  const safeRef = input.reference.replace(/[^a-zA-Z0-9_-]/g, "");
  const prefix = input.type === "transfer" ? "transferencia" : "deposito";
  doc.save(`walk-comprovativo-${prefix}-${safeRef || "recibo"}.pdf`);
}
