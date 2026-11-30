import { formatMinorMoney } from "./money";
import {
  SUPPORTED_CURRENCIES,
  type CurrencyCode,
  type TransactionDetailPayload,
  type TransactionStatus,
  type TransactionType,
} from "./types";

export type TransactionDetailErrorKind =
  | "not_found"
  | "session_expired"
  | "unauthorized"
  | "network"
  | "invalid_id"
  | "unexpected";

export interface TransactionDetailErrorState {
  kind: TransactionDetailErrorKind;
  title: string;
  description: string;
  canRetry: boolean;
  requiresReauth: boolean;
}

const VALID_CURRENCIES = new Set<string>(SUPPORTED_CURRENCIES);
const VALID_DIRECTIONS = new Set<string>(["credit", "debit"]);
const VALID_STATUSES = new Set<string>([
  "completed",
  "pending",
  "failed",
  "reversed",
  "cancelled",
]);

/**
 * Runtime payload validator ensuring the detail UI never renders corrupted,
 * partial, or mismatched transaction data.
 */
export function isValidTransactionDetailPayload(
  input: unknown,
  expectedId?: string
): input is TransactionDetailPayload {
  if (!input || typeof input !== "object") return false;
  const obj = input as Record<string, unknown>;
  const tx = obj.transaction;
  if (!tx || typeof tx !== "object") return false;

  const t = tx as Record<string, unknown>;
  if (typeof t.id !== "string" || !t.id.trim()) return false;
  if (expectedId && t.id !== expectedId) return false;
  if (typeof t.reference !== "string" || !t.reference.trim()) return false;
  if (typeof t.currency !== "string" || !VALID_CURRENCIES.has(t.currency)) {
    return false;
  }
  if (typeof t.direction !== "string" || !VALID_DIRECTIONS.has(t.direction)) {
    return false;
  }
  if (typeof t.status !== "string" || !VALID_STATUSES.has(t.status)) {
    return false;
  }
  if (
    typeof t.amountMinor !== "number" ||
    !Number.isSafeInteger(t.amountMinor) ||
    t.amountMinor < 0
  ) {
    return false;
  }
  if (
    typeof t.feeMinor !== "number" ||
    !Number.isSafeInteger(t.feeMinor) ||
    t.feeMinor < 0
  ) {
    return false;
  }
  if (typeof t.title !== "string" || typeof t.counterpartyName !== "string") {
    return false;
  }
  if (typeof t.createdAt !== "string" || !t.createdAt) return false;
  if (!Array.isArray(obj.ledgerEntries)) return false;

  return true;
}

/**
 * Normalizes a validated TransactionDetailPayload so legacy callers or minimal
 * test mocks without `capabilities` still receive safe, conservative defaults.
 */
export function normalizeTransactionDetailPayload(
  payload: TransactionDetailPayload
): TransactionDetailPayload {
  const tx = payload.transaction;
  const capabilities = payload.capabilities ?? {
    canSettle:
      tx.status === "pending" &&
      (tx.type === "transfer_out" || tx.type === "internal_transfer"),
    canCancel:
      tx.status === "pending" &&
      (tx.type === "transfer_out" || tx.type === "internal_transfer"),
    canFail:
      tx.status === "pending" &&
      (tx.type === "transfer_out" || tx.type === "internal_transfer"),
    canDownloadReceipt: true,
    canShare: true,
    canCopyReference: Boolean(tx.reference),
    canReportProblem: true,
    canViewBeneficiary: Boolean(payload.beneficiary),
    canRetry: false,
    retryHref: null,
  };

  return {
    transaction: tx,
    ledgerEntries: Array.isArray(payload.ledgerEntries)
      ? payload.ledgerEntries
      : [],
    account: payload.account ?? null,
    card: payload.card ?? null,
    beneficiary: payload.beneficiary ?? null,
    fxConversion: payload.fxConversion ?? null,
    failureReason: payload.failureReason ?? null,
    completedAt:
      payload.completedAt ?? (tx.status === "completed" ? tx.updatedAt : null),
    capabilities,
  };
}

/**
 * Classifies API/network errors into clear, distinct UX states — never collapsing
 * auth, network, forbidden, or server errors into "Movimento não encontrado".
 */
export function classifyTransactionFetchError(params: {
  status?: number;
  code?: string;
  serverMessage?: string;
  isNetworkError?: boolean;
}): TransactionDetailErrorState {
  if (params.isNetworkError) {
    return {
      kind: "network",
      title: "Sem ligação ao servidor",
      description:
        "Não foi possível contactar a WALK. Verifica a tua ligação à internet e tenta novamente.",
      canRetry: true,
      requiresReauth: false,
    };
  }

  if (params.status === 401 || params.code === "SESSION_EXPIRED") {
    return {
      kind: "session_expired",
      title: "Sessão expirada",
      description:
        "Por motivos de segurança, a tua sessão terminou. Inicia sessão novamente para consultar este movimento.",
      canRetry: false,
      requiresReauth: true,
    };
  }

  if (params.status === 403 || params.code === "FORBIDDEN") {
    return {
      kind: "unauthorized",
      title: "Acesso não autorizado",
      description:
        "Não tens permissão para consultar os detalhes deste movimento nesta conta.",
      canRetry: false,
      requiresReauth: false,
    };
  }

  if (params.status === 404 || params.code === "TRANSACTION_NOT_FOUND") {
    return {
      kind: "not_found",
      title: "Movimento indisponível",
      description:
        "Este movimento não foi encontrado na tua conta ou já não está disponível nesta sessão. Podes tentar novamente ou regressar à lista.",
      canRetry: true,
      requiresReauth: false,
    };
  }

  if (params.status === 400 || params.code === "INVALID_TRANSACTION_ID") {
    return {
      kind: "invalid_id",
      title: "Identificador inválido",
      description:
        "O identificador deste movimento não é válido. Volta à lista e seleciona o movimento novamente.",
      canRetry: false,
      requiresReauth: false,
    };
  }

  return {
    kind: "unexpected",
    title: "Não foi possível carregar o movimento",
    description:
      params.serverMessage && params.serverMessage.length < 180
        ? params.serverMessage
        : "Ocorreu um erro inesperado ao obter os detalhes da operação. Tenta novamente dentro de instantes.",
    canRetry: true,
    requiresReauth: false,
  };
}

export function formatTransactionTypeLabel(type: TransactionType): string {
  const labels: Record<TransactionType, string> = {
    transfer_in: "Transferência recebida",
    transfer_out: "Transferência enviada",
    internal_transfer: "Transferência interna",
    fx_conversion: "Câmbio multimoeda",
    card_payment: "Compra com cartão",
    service_payment: "Pagamento de serviço",
    refund: "Reembolso",
    demo_topup: "Dotação de demonstração",
  };
  return labels[type] ?? "Movimento financeiro";
}

export interface TransactionStatusVisual {
  label: string;
  tone: "success" | "warning" | "danger" | "neutral";
  shortNote: string;
}

export function getTransactionStatusVisual(
  status: TransactionStatus
): TransactionStatusVisual {
  switch (status) {
    case "completed":
      return {
        label: "Concluído",
        tone: "success",
        shortNote: "Operação liquidada e contabilizada",
      };
    case "pending":
      return {
        label: "Pendente",
        tone: "warning",
        shortNote: "Em processamento · valor reservado",
      };
    case "failed":
      return {
        label: "Falhado",
        tone: "danger",
        shortNote: "Recusado · sem débito no saldo",
      };
    case "cancelled":
      return {
        label: "Cancelado",
        tone: "neutral",
        shortNote: "Operação cancelada · saldo libertado",
      };
    case "reversed":
      return {
        label: "Reembolsado",
        tone: "neutral",
        shortNote: "Valor revertido para a conta",
      };
    default:
      return {
        label: status,
        tone: "neutral",
        shortNote: "Estado registado",
      };
  }
}

export function formatDateWithTimezonePt(
  iso: string,
  timeZone = "Europe/Lisbon"
): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat("pt-PT", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone,
      timeZoneName: "short",
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("pt-PT", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  }
}

export function formatSystemAccountLabel(code: string | null): string {
  if (!code) return "Conta de liquidação";
  const map: Record<string, string> = {
    SYS_DEMO_INFLOW: "Compensação de entradas (Demo)",
    SYS_DEMO_SETTLEMENT: "Liquidação de pagamentos (Demo)",
    SYS_DEMO_POOL: "Tesouraria de demonstração",
    SYS_EXTERNAL_SETTLEMENT: "Liquidação externa",
    SYS_FEE_REVENUE: "Comissões WALK",
    SYS_FX_CLEARING: "Compensação cambial FX",
  };
  return map[code] ?? "Conta técnica de liquidação";
}

export function buildSupportHrefForTransaction(
  detail: TransactionDetailPayload
): string {
  const tx = detail.transaction;
  const qs = new URLSearchParams();
  qs.set("ref", tx.reference);
  qs.set("subject", `Problema com movimento ${tx.reference}`);
  const category =
    tx.type === "fx_conversion"
      ? "Câmbio Multimoeda"
      : tx.type === "card_payment"
        ? "WALK Card"
        : "Transferências e Pagamentos";
  qs.set("category", category);
  return `/app/ajuda?${qs.toString()}`;
}

export function buildTransactionReceiptText(
  detail: TransactionDetailPayload,
  timeZone = "Europe/Lisbon"
): string {
  const { transaction: tx, account, card, fxConversion, failureReason, completedAt } =
    detail;
  const statusInfo = getTransactionStatusVisual(tx.status);
  const signedAmount =
    tx.direction === "debit" ? -tx.amountMinor : tx.amountMinor;

  const lines: Array<string | null> = [
    tx.isSimulated
      ? "WALK FINTECH — COMPROVATIVO DE OPERAÇÃO (MODO DEMO)"
      : "WALK FINTECH — COMPROVATIVO DE OPERAÇÃO",
    "====================================================",
    `Referência:     ${tx.reference}`,
    `Identificador:  ${tx.id}`,
    `Estado:         ${statusInfo.label}`,
    `Tipo:           ${formatTransactionTypeLabel(tx.type)}`,
    `Título:         ${tx.title}`,
    `Contraparte:    ${tx.counterpartyName}`,
    account ? `Conta:          ${account.accountLabel} (${account.maskedNumber})` : null,
    card ? `Cartão:         ${card.label} (•••• ${card.last4})` : null,
    `Categoria:      ${tx.category}`,
    `Montante:       ${formatMinorMoney(signedAmount, tx.currency, { signed: true })}`,
    `Moeda original: ${tx.currency}`,
    tx.feeMinor > 0
      ? `Comissão:       ${formatMinorMoney(tx.feeMinor, tx.currency)}`
      : null,
    `Criado em:      ${formatDateWithTimezonePt(tx.createdAt, timeZone)}`,
    completedAt
      ? `Concluído em:   ${formatDateWithTimezonePt(completedAt, timeZone)}`
      : null,
    failureReason ? `Motivo falha:   ${failureReason}` : null,
    tx.description ? `Descrição:      ${tx.description}` : null,
  ];

  if (fxConversion) {
    lines.push(
      "",
      "--- DETALHE DA CONVERSÃO CAMBIAL ---",
      `Montante original:  ${formatMinorMoney(fxConversion.sourceAmountMinor, fxConversion.fromCurrency)}`,
      `Comissão cambial:   ${formatMinorMoney(fxConversion.feeMinor, fxConversion.fromCurrency)}`,
      `Taxa aplicada:      ${fxConversion.offeredRateDisplay}`,
      `Montante final:     ${formatMinorMoney(fxConversion.receiveAmountMinor, fxConversion.toCurrency)}`,
      `Fornecedor taxa:    ${fxConversion.providerName}`
    );
  }

  if (tx.isSimulated) {
    lines.push(
      "",
      "AVISO: Operação registada em ambiente de demonstração WALK sem movimentação de fundos reais."
    );
  }

  return lines.filter((l): l is string => l !== null).join("\n");
}

export function buildTransactionSharePayload(
  detail: TransactionDetailPayload,
  timeZone = "Europe/Lisbon"
): { title: string; text: string } {
  const { transaction: tx } = detail;
  const statusInfo = getTransactionStatusVisual(tx.status);
  const signedAmount =
    tx.direction === "debit" ? -tx.amountMinor : tx.amountMinor;
  const formattedAmount = formatMinorMoney(signedAmount, tx.currency, {
    signed: true,
  });
  return {
    title: `Comprovativo WALK · ${tx.reference}`,
    text: [
      `WALK Fintech — ${tx.title}`,
      `Montante: ${formattedAmount}`,
      `Estado: ${statusInfo.label}`,
      `Contraparte: ${tx.counterpartyName}`,
      `Referência: ${tx.reference}`,
      `Data: ${formatDateWithTimezonePt(tx.createdAt, timeZone)}`,
    ].join("\n"),
  };
}

export function formatCurrencyNamePt(currency: CurrencyCode): string {
  const names: Record<CurrencyCode, string> = {
    EUR: "Euro (EUR)",
    USD: "Dólar americano (USD)",
    GBP: "Libra esterlina (GBP)",
    MZN: "Metical moçambicano (MZN)",
  };
  return names[currency] ?? currency;
}

export type TransactionDetailFetchOutcome =
  | { status: "ok"; data: TransactionDetailPayload }
  | { status: "error"; error: TransactionDetailErrorState }
  | { status: "stale" }
  | { status: "deduped" };

export type FetchLike = (
  input: string,
  init?: RequestInit
) => Promise<{
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}>;

/**
 * Concurrency-safe fetcher used by TransactionDetailModal.
 * Guarantees:
 * - No duplicate requests for rapid identical clicks while in-flight
 * - Stale responses from previous selections are aborted & ignored
 * - Strict runtime validation of canonical TransactionDetailPayload
 * - Explicit error classification (401/403/404/400/5xx/network)
 */
export class TransactionDetailFetcher {
  private seq = 0;
  private controller: AbortController | null = null;
  private inFlightId: string | null = null;

  constructor(private readonly fetchImpl: FetchLike) {}

  reset(): void {
    this.controller?.abort();
    this.controller = null;
    this.inFlightId = null;
    this.seq += 1;
  }

  async load(
    transactionId: string,
    options?: { force?: boolean }
  ): Promise<TransactionDetailFetchOutcome> {
    const normalizedId = transactionId.trim();
    if (!normalizedId) {
      return {
        status: "error",
        error: classifyTransactionFetchError({
          status: 400,
          code: "INVALID_TRANSACTION_ID",
        }),
      };
    }

    if (!options?.force && this.inFlightId === normalizedId) {
      return { status: "deduped" };
    }

    this.controller?.abort();
    const controller = new AbortController();
    this.controller = controller;
    this.inFlightId = normalizedId;
    const seq = ++this.seq;

    try {
      const res = await this.fetchImpl(
        `/api/transactions/${encodeURIComponent(normalizedId)}`,
        {
          method: "GET",
          credentials: "include",
          cache: "no-store",
          signal: controller.signal,
        }
      );

      if (seq !== this.seq || controller.signal.aborted) {
        return { status: "stale" };
      }

      let parsed: unknown = null;
      try {
        parsed = await res.json();
      } catch {
        parsed = null;
      }

      if (seq !== this.seq || controller.signal.aborted) {
        return { status: "stale" };
      }

      if (!res.ok) {
        const errObj =
          parsed && typeof parsed === "object"
            ? (parsed as { error?: unknown; code?: unknown })
            : {};
        return {
          status: "error",
          error: classifyTransactionFetchError({
            status: res.status,
            code: typeof errObj.code === "string" ? errObj.code : undefined,
            serverMessage:
              typeof errObj.error === "string" ? errObj.error : undefined,
          }),
        };
      }

      if (!isValidTransactionDetailPayload(parsed, normalizedId)) {
        return {
          status: "error",
          error: classifyTransactionFetchError({
            status: 500,
            serverMessage:
              "Os dados devolvidos pelo servidor não correspondem ao formato esperado.",
          }),
        };
      }

      return {
        status: "ok",
        data: normalizeTransactionDetailPayload(parsed),
      };
    } catch (err) {
      if (seq !== this.seq || controller.signal.aborted) {
        return { status: "stale" };
      }
      if (err instanceof DOMException && err.name === "AbortError") {
        return { status: "stale" };
      }
      return {
        status: "error",
        error: classifyTransactionFetchError({ isNetworkError: true }),
      };
    } finally {
      if (this.inFlightId === normalizedId && seq === this.seq) {
        this.inFlightId = null;
      }
    }
  }
}
