import { calculateBpsFeeMinor, parseMoneyInputToMinor } from "./money";
import type {
  AccountSummary,
  BeneficiaryRecord,
  CardRecord,
  CurrencyCode,
  TransactionRecord,
} from "./types";

export type EffectiveCardStatus = "active" | "frozen" | "expired" | "cancelled";

/**
 * Evaluates MM/YY expiry strings accurately against the end of the expiry month (UTC).
 * Returns false if format is not MM/YY so invalid strings never falsely lock a card.
 */
export function isCardExpired(
  expiryDisplay: string,
  now: Date = new Date()
): boolean {
  const match = /^(\d{2})\/(\d{2})$/.exec(expiryDisplay.trim());
  if (!match) return false;
  const month = Number(match[1]);
  const yearTwoDigits = Number(match[2]);
  if (month < 1 || month > 12) return false;

  const fullYear = 2000 + yearTwoDigits;
  // Day 0 of next month is the last calendar day of `month`
  const expiryEndUtc = Date.UTC(fullYear, month, 0, 23, 59, 59, 999);
  return now.getTime() > expiryEndUtc;
}

/**
 * Resolves the real display state of a card without mutating ledger/DB state.
 * Priority: cancelled > expired > frozen > active.
 */
export function resolveCardEffectiveStatus(
  card: Pick<CardRecord, "status" | "expiryDisplay">,
  now: Date = new Date()
): EffectiveCardStatus {
  if (card.status === "cancelled") return "cancelled";
  if (isCardExpired(card.expiryDisplay, now)) return "expired";
  if (card.status === "frozen") return "frozen";
  return "active";
}

export const CARD_STATUS_DISPLAY: Record<
  EffectiveCardStatus,
  {
    label: string;
    shortDesc: string;
    tone: "success" | "warning" | "danger" | "neutral";
  }
> = {
  active: {
    label: "Ativo",
    shortDesc: "Pronto para pagamentos dentro dos limites definidos.",
    tone: "success",
  },
  frozen: {
    label: "Bloqueado",
    shortDesc: "Temporariamente pausado. Podes desbloquear a qualquer momento.",
    tone: "warning",
  },
  expired: {
    label: "Expirado",
    shortDesc: "Validade terminada. Emite um novo cartão para continuar.",
    tone: "neutral",
  },
  cancelled: {
    label: "Cancelado",
    shortDesc: "Encerrado permanentemente. Não pode ser reativado.",
    tone: "danger",
  },
};

export function resolveCardCurrency(
  card: Pick<CardRecord, "accountId">,
  accounts: AccountSummary[],
  fallback: CurrencyCode = "EUR"
): CurrencyCode {
  const linked = accounts.find((acc) => acc.id === card.accountId);
  return linked?.currency ?? fallback;
}

/**
 * Filters a user's own saved beneficiaries by search query across name, bank,
 * country, currency, or account identifier.
 */
export function filterBeneficiaries(
  beneficiaries: BeneficiaryRecord[],
  query: string
): BeneficiaryRecord[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) {
    return [...beneficiaries].sort((a, b) => {
      if (a.isFavorite !== b.isFavorite) return a.isFavorite ? -1 : 1;
      return a.name.localeCompare(b.name, "pt");
    });
  }
  return beneficiaries
    .filter((b) => {
      const haystack =
        `${b.name} ${b.bankName} ${b.country} ${b.currency} ${b.accountIdentifier}`.toLowerCase();
      return haystack.includes(trimmed);
    })
    .sort((a, b) => {
      if (a.isFavorite !== b.isFavorite) return a.isFavorite ? -1 : 1;
      return a.name.localeCompare(b.name, "pt");
    });
}

/**
 * Extracts real recent beneficiaries exclusively from the authenticated user's
 * own transfer history matched against their own saved beneficiaries.
 * Never fabricates recipients.
 */
export function getRecentBeneficiaries(
  beneficiaries: BeneficiaryRecord[],
  recentTransactions: TransactionRecord[],
  maxCount = 5
): BeneficiaryRecord[] {
  if (beneficiaries.length === 0) return [];

  const byId = new Map(beneficiaries.map((b) => [b.id, b]));
  const byName = new Map(
    beneficiaries.map((b) => [b.name.trim().toLowerCase(), b])
  );
  const picked: BeneficiaryRecord[] = [];
  const seen = new Set<string>();

  // 1. Prioritize recipients from actual recent outgoing transfers
  for (const tx of recentTransactions) {
    if (tx.type !== "transfer_out") continue;
    const metaBenId =
      tx.metadata && typeof tx.metadata.beneficiaryId === "string"
        ? tx.metadata.beneficiaryId
        : null;
    const match =
      (metaBenId ? byId.get(metaBenId) : undefined) ??
      byName.get(tx.counterpartyName.trim().toLowerCase());
    if (match && !seen.has(match.id)) {
      seen.add(match.id);
      picked.push(match);
      if (picked.length >= maxCount) return picked;
    }
  }

  // 2. Fill remaining slots with saved favorites (strictly real saved beneficiaries)
  for (const b of beneficiaries) {
    if (b.isFavorite && !seen.has(b.id)) {
      seen.add(b.id);
      picked.push(b);
      if (picked.length >= maxCount) return picked;
    }
  }

  return picked;
}

/**
 * Computes transparent demo transfer fee matching server transfer.service.ts exactly.
 */
export function estimateTransferFeeClient(params: {
  kind: "beneficiary" | "own_account";
  currency: CurrencyCode;
  amountMinor: number;
  beneficiaryCountry?: string;
}): { feeMinor: number; explanation: string } {
  if (params.amountMinor <= 0) {
    return {
      feeMinor: 0,
      explanation: "Sem comissão calculada até introduzires um montante válido.",
    };
  }
  if (params.kind === "own_account") {
    return {
      feeMinor: 0,
      explanation:
        "Transferências entre contas próprias na mesma moeda são gratuitas.",
    };
  }
  if (
    params.currency === "EUR" &&
    (!params.beneficiaryCountry || params.beneficiaryCountry === "Portugal")
  ) {
    return {
      feeMinor: 0,
      explanation: "Transferência SEPA padrão sem comissão (modo demo).",
    };
  }
  const feeMinor = calculateBpsFeeMinor(params.amountMinor, 15, 50, "HALF_UP");
  return {
    feeMinor,
    explanation:
      "Comissão transparente de 0,15% (mín. 0,50) para rede internacional simulada.",
  };
}

export interface TransferValidationResult {
  valid: boolean;
  amountMinor: number;
  feeMinor: number;
  totalDebitMinor: number;
  fieldErrors: Partial<
    Record<"fromAccountId" | "destination" | "amount" | "description", string>
  >;
  generalError?: string;
}

export function validateTransferDraft(params: {
  kind: "beneficiary" | "own_account";
  fromAccount?: AccountSummary;
  toAccount?: AccountSummary;
  beneficiary?: BeneficiaryRecord;
  amountInput: string;
  description: string;
}): TransferValidationResult {
  const fieldErrors: TransferValidationResult["fieldErrors"] = {};

  if (!params.fromAccount) {
    fieldErrors.fromAccountId = "Seleciona a conta de origem.";
  } else if (params.fromAccount.status !== "active") {
    fieldErrors.fromAccountId = "A conta de origem encontra-se bloqueada.";
  }

  if (params.kind === "beneficiary") {
    if (!params.beneficiary) {
      fieldErrors.destination = "Seleciona um beneficiário válido.";
    }
  } else {
    if (!params.toAccount) {
      fieldErrors.destination = "Seleciona a conta própria de destino.";
    } else if (
      params.fromAccount &&
      params.toAccount.id === params.fromAccount.id
    ) {
      fieldErrors.destination =
        "A conta de destino tem de ser diferente da conta de origem.";
    } else if (
      params.fromAccount &&
      params.toAccount.currency !== params.fromAccount.currency
    ) {
      fieldErrors.destination =
        "Moedas diferentes entre contas próprias requerem o Câmbio Multimoeda.";
    }
  }

  let amountMinor = 0;
  const currency = params.fromAccount?.currency ?? "EUR";
  if (!params.amountInput.trim()) {
    fieldErrors.amount = "Introduz o montante a enviar.";
  } else {
    try {
      amountMinor = parseMoneyInputToMinor(params.amountInput, currency);
      if (amountMinor <= 0) {
        fieldErrors.amount = "O montante deve ser superior a zero.";
      } else if (amountMinor > 50_000_000) {
        fieldErrors.amount = "Montante excede o limite máximo de demonstração.";
      }
    } catch (err) {
      fieldErrors.amount =
        err instanceof Error ? err.message : "Montante inválido.";
    }
  }

  if (params.description.trim().length > 140) {
    fieldErrors.description =
      "A descrição não pode ultrapassar 140 caracteres.";
  }

  const { feeMinor } = estimateTransferFeeClient({
    kind: params.kind,
    currency,
    amountMinor,
    beneficiaryCountry: params.beneficiary?.country,
  });
  const totalDebitMinor = amountMinor + feeMinor;

  if (
    !fieldErrors.amount &&
    params.fromAccount &&
    amountMinor > 0 &&
    params.fromAccount.availableMinor < totalDebitMinor
  ) {
    fieldErrors.amount =
      "Saldo disponível insuficiente para cobrir o montante e a comissão.";
  }

  const valid = Object.keys(fieldErrors).length === 0;
  return {
    valid,
    amountMinor,
    feeMinor,
    totalDebitMinor,
    fieldErrors,
    generalError: valid
      ? undefined
      : Object.values(fieldErrors)[0] ?? "Revê os dados da transferência.",
  };
}

export interface PaymentValidationResult {
  valid: boolean;
  amountMinor: number;
  fieldErrors: Partial<
    Record<"accountId" | "merchantName" | "serviceRef" | "amount" | "nextRunAt", string>
  >;
  generalError?: string;
}

export function validateServicePaymentDraft(params: {
  account?: AccountSummary;
  merchantName: string;
  serviceRef: string;
  amountInput: string;
  scheduleMode: "now" | "scheduled";
  nextRunAt: string;
}): PaymentValidationResult {
  const fieldErrors: PaymentValidationResult["fieldErrors"] = {};

  if (!params.account) {
    fieldErrors.accountId = "Seleciona a conta de origem.";
  } else if (params.account.status !== "active") {
    fieldErrors.accountId = "A conta selecionada está bloqueada.";
  }

  if (params.merchantName.trim().length < 2) {
    fieldErrors.merchantName = "Indica o nome da entidade ou comerciante.";
  } else if (params.merchantName.trim().length > 80) {
    fieldErrors.merchantName = "Nome da entidade demasiado longo.";
  }

  if (params.serviceRef.trim().length < 3) {
    fieldErrors.serviceRef =
      "Introduz uma referência de serviço válida (mín. 3 caracteres).";
  } else if (params.serviceRef.trim().length > 40) {
    fieldErrors.serviceRef = "Referência de serviço demasiado longa.";
  }

  let amountMinor = 0;
  const currency = params.account?.currency ?? "EUR";
  if (!params.amountInput.trim()) {
    fieldErrors.amount = "Introduz o montante do pagamento.";
  } else {
    try {
      amountMinor = parseMoneyInputToMinor(params.amountInput, currency);
      if (amountMinor <= 0) {
        fieldErrors.amount = "O montante deve ser superior a zero.";
      } else if (amountMinor > 20_000_000) {
        fieldErrors.amount = "Montante excede o limite de demonstração.";
      }
    } catch (err) {
      fieldErrors.amount =
        err instanceof Error ? err.message : "Montante inválido.";
    }
  }

  if (
    !fieldErrors.amount &&
    params.scheduleMode === "now" &&
    params.account &&
    amountMinor > 0 &&
    params.account.availableMinor < amountMinor
  ) {
    fieldErrors.amount =
      "Saldo disponível insuficiente para efetuar o pagamento imediato.";
  }

  if (params.scheduleMode === "scheduled" && params.nextRunAt) {
    const parsed = Date.parse(params.nextRunAt);
    if (Number.isNaN(parsed)) {
      fieldErrors.nextRunAt = "Data de agendamento inválida.";
    }
  }

  const valid = Object.keys(fieldErrors).length === 0;
  return {
    valid,
    amountMinor,
    fieldErrors,
    generalError: valid
      ? undefined
      : Object.values(fieldErrors)[0] ?? "Revê os dados do pagamento.",
  };
}

export type FetchOutcome<T> =
  | { ok: true; status: number; data: T }
  | {
      ok: false;
      status: number;
      error: string;
      sessionExpired?: boolean;
      isTimeout?: boolean;
      isNetworkError?: boolean;
    };

/**
 * Executes a same-origin JSON API call with explicit timeout and honest error
 * classification. NEVER auto-retries financial mutations.
 */
export async function fetchJsonWithTimeout<T>(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs = 15_000
): Promise<FetchOutcome<T>> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(input, {
      credentials: "include",
      cache: "no-store",
      ...init,
      signal: controller.signal,
    });

    if (res.status === 401) {
      return {
        ok: false,
        status: 401,
        error: "A tua sessão expirou. Inicia sessão novamente para continuar.",
        sessionExpired: true,
      };
    }

    let payload: unknown = null;
    try {
      payload = await res.json();
    } catch {
      payload = null;
    }

    if (!res.ok) {
      const message =
        payload &&
        typeof payload === "object" &&
        typeof (payload as { error?: unknown }).error === "string"
          ? (payload as { error: string }).error
          : `O servidor respondeu com erro (HTTP ${res.status}).`;
      return {
        ok: false,
        status: res.status,
        error: message,
      };
    }

    return {
      ok: true,
      status: res.status,
      data: payload as T,
    };
  } catch (err) {
    const isTimeout =
      err instanceof DOMException && err.name === "AbortError";
    return {
      ok: false,
      status: 0,
      isTimeout,
      isNetworkError: !isTimeout,
      error: isTimeout
        ? "A operação excedeu o tempo limite de resposta. Não reenvies automaticamente — verifica primeiro o estado pelo identificador de idempotência."
        : "Falha de ligação à rede. Verifica a tua ligação antes de tentar novamente.",
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
