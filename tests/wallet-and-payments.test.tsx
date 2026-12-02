import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET as getCards } from "@/app/api/cards/route";
import { PATCH as patchCard } from "@/app/api/cards/[id]/route";
import {
  GET as getTransferStatus,
  POST as postTransfer,
} from "@/app/api/transfers/route";
import { POST as postResolveTransfer } from "@/app/api/transfers/[id]/resolve/route";
import {
  GET as getPayments,
  POST as postPayment,
} from "@/app/api/payments/route";
import { CardWalletDeck } from "@/components/app/CardWalletDeck";
import { DashboardCardsStrip } from "@/components/app/DashboardCardsStrip";
import { PaymentReceiptView } from "@/components/app/PaymentReceiptView";
import { TransferFlow } from "@/components/app/TransferFlow";
import { resetDbConnectionForTests } from "@/lib/db";
import { resetRateLimitsForTests } from "@/lib/security/rate-limit";
import {
  registerUser,
  revokeSessionByRawToken,
  SESSION_COOKIE_NAME,
} from "@/lib/services/auth.service";
import { createUserCard } from "@/lib/services/card.service";
import { getDashboardAnalytics } from "@/lib/services/finance.service";
import {
  creditSyntheticDemoFunds,
  getUserAccounts,
  listUserTransactions,
  verifyGlobalLedgerInvariant,
} from "@/lib/services/ledger.service";
import { createBeneficiary } from "@/lib/services/user.service";
import {
  estimateTransferFeeClient,
  fetchJsonWithTimeout,
  filterBeneficiaries,
  getRecentBeneficiaries,
  isCardExpired,
  resolveCardCurrency,
  resolveCardEffectiveStatus,
  validateServicePaymentDraft,
  validateTransferDraft,
} from "@/lib/wallet-helpers";
import type {
  AccountSummary,
  BeneficiaryRecord,
  CardRecord,
  TransactionRecord,
} from "@/lib/types";

function makeReq(
  url: string,
  opts: {
    method?: string;
    token?: string;
    body?: unknown;
    headers?: Record<string, string>;
  } = {}
): NextRequest {
  const headers: Record<string, string> = {
    origin: "http://localhost:3000",
    host: "localhost:3000",
    ...(opts.headers ?? {}),
  };
  if (opts.token) {
    headers.cookie = `${SESSION_COOKIE_NAME}=${opts.token}`;
  }
  if (opts.body !== undefined && !headers["content-type"]) {
    headers["content-type"] = "application/json";
  }
  return new NextRequest(url, {
    method: opts.method ?? "GET",
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
}

const SAMPLE_ACCOUNTS: AccountSummary[] = [
  {
    id: "acc-eur",
    userId: "u-1",
    currency: "EUR",
    accountNumber: "DEMO-PT50-0092-11112222",
    status: "active",
    isPrimary: true,
    balanceMinor: 150000,
    pendingDebitMinor: 0,
    availableMinor: 150000,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "acc-mzn",
    userId: "u-1",
    currency: "MZN",
    accountNumber: "DEMO-MZ59-0092-33334444",
    status: "active",
    isPrimary: false,
    balanceMinor: 500000,
    pendingDebitMinor: 0,
    availableMinor: 500000,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];

const SAMPLE_BENEFICIARIES: BeneficiaryRecord[] = [
  {
    id: "ben-1",
    userId: "u-1",
    name: "Sofia Almeida",
    bankName: "Millennium BCP",
    accountIdentifier: "PT50 0033 0000 1234 5678 9012 3",
    currency: "EUR",
    country: "Portugal",
    email: "sofia@example.com",
    isFavorite: true,
    createdAt: "2026-01-05T10:00:00.000Z",
  },
  {
    id: "ben-2",
    userId: "u-1",
    name: "Mateus Macamo",
    bankName: "BIM Maputo",
    accountIdentifier: "MZ59 0001 0000 5555 8888 9999 1",
    currency: "MZN",
    country: "Moçambique",
    email: null,
    isFavorite: false,
    createdAt: "2026-01-06T10:00:00.000Z",
  },
];

const SAMPLE_CARDS: CardRecord[] = [
  {
    id: "crd-active",
    userId: "u-1",
    accountId: "acc-eur",
    label: "WALK Principal",
    holderName: "DANIEL MENDES",
    tier: "walk_premium",
    kind: "physical",
    status: "active",
    last4: "4829",
    expiryDisplay: "08/29",
    material: "brushed_metal",
    accent: "emerald",
    monthlyLimitMinor: 300000,
    dailyLimitMinor: 100000,
    spentThisMonthMinor: 42500,
    onlinePaymentsEnabled: true,
    internationalEnabled: true,
    contactlessEnabled: true,
    atmEnabled: true,
    orderStatus: "delivered_demo",
    shippingCity: "Lisboa",
    createdAt: "2026-01-10T10:00:00.000Z",
  },
  {
    id: "crd-frozen",
    userId: "u-1",
    accountId: "acc-mzn",
    label: "WALK Viagem MZN",
    holderName: "DANIEL MENDES",
    tier: "walk_dark",
    kind: "virtual",
    status: "frozen",
    last4: "9012",
    expiryDisplay: "11/28",
    material: "matte_titanium",
    accent: "silver",
    monthlyLimitMinor: 200000,
    dailyLimitMinor: 80000,
    spentThisMonthMinor: 15000,
    onlinePaymentsEnabled: true,
    internationalEnabled: true,
    contactlessEnabled: false,
    atmEnabled: false,
    orderStatus: null,
    shippingCity: null,
    createdAt: "2026-02-01T10:00:00.000Z",
  },
  {
    id: "crd-expired",
    userId: "u-1",
    accountId: "acc-eur",
    label: "WALK Antigo",
    holderName: "DANIEL MENDES",
    tier: "walk_plus",
    kind: "virtual",
    status: "active",
    last4: "1104",
    expiryDisplay: "01/25",
    material: "polymer",
    accent: "forest",
    monthlyLimitMinor: 100000,
    dailyLimitMinor: 50000,
    spentThisMonthMinor: 0,
    onlinePaymentsEnabled: false,
    internationalEnabled: false,
    contactlessEnabled: false,
    atmEnabled: false,
    orderStatus: null,
    shippingCity: null,
    createdAt: "2024-01-01T10:00:00.000Z",
  },
];

describe("Digital Wallet — Card states, loading, error recovery & security boundaries", () => {
  const refNow = new Date("2026-11-29T12:00:00.000Z");

  it("accurately computes expired, frozen, cancelled, and active states + linked currency", () => {
    expect(isCardExpired("01/25", refNow)).toBe(true);
    expect(isCardExpired("11/26", refNow)).toBe(false);
    expect(isCardExpired("10/26", refNow)).toBe(true);
    expect(isCardExpired("08/29", refNow)).toBe(false);
    expect(isCardExpired("invalid", refNow)).toBe(false);

    expect(resolveCardEffectiveStatus(SAMPLE_CARDS[0], refNow)).toBe("active");
    expect(resolveCardEffectiveStatus(SAMPLE_CARDS[1], refNow)).toBe("frozen");
    expect(resolveCardEffectiveStatus(SAMPLE_CARDS[2], refNow)).toBe("expired");
    expect(
      resolveCardEffectiveStatus(
        { status: "cancelled", expiryDisplay: "08/29" },
        refNow
      )
    ).toBe("cancelled");

    expect(resolveCardCurrency(SAMPLE_CARDS[0], SAMPLE_ACCOUNTS)).toBe("EUR");
    expect(resolveCardCurrency(SAMPLE_CARDS[1], SAMPLE_ACCOUNTS)).toBe("MZN");
  });

  it("renders loading, error with retry, empty, active, frozen, and expired states cleanly without CVV/third-party leakage", () => {
    const loadingHtml = renderToStaticMarkup(
      <CardWalletDeck
        cards={[]}
        accounts={[]}
        selectedId={null}
        onSelect={() => {}}
        loading={true}
      />
    );
    expect(loadingHtml).toContain("animate-pulse");

    const errorHtml = renderToStaticMarkup(
      <CardWalletDeck
        cards={[]}
        accounts={[]}
        selectedId={null}
        onSelect={() => {}}
        error="Falha de rede ao consultar cartões."
        onRetry={() => {}}
      />
    );
    expect(errorHtml).toContain("Erro ao carregar cartões");
    expect(errorHtml).toContain("Tentar novamente");

    const emptyHtml = renderToStaticMarkup(
      <CardWalletDeck
        cards={[]}
        accounts={[]}
        selectedId={null}
        onSelect={() => {}}
        onRequestCreate={() => {}}
      />
    );
    expect(emptyHtml).toContain("Nenhum cartão disponível");

    const activeHtml = renderToStaticMarkup(
      <CardWalletDeck
        cards={SAMPLE_CARDS}
        accounts={SAMPLE_ACCOUNTS}
        selectedId="crd-active"
        onSelect={() => {}}
        now={refNow}
      />
    );
    expect(activeHtml).toContain("WALK Principal");
    expect(activeHtml).toContain("4829");
    expect(activeHtml).toContain("Ativo");
    expect(activeHtml).toContain("Detalhes autorizados");
    expect(activeHtml).toContain('role="tablist"');
    expect(activeHtml).not.toMatch(/Visa|Mastercard|Apple Pay configurado/i);
    expect(activeHtml).not.toMatch(/CVV\s+\d{3}/);

    const expiredHtml = renderToStaticMarkup(
      <CardWalletDeck
        cards={SAMPLE_CARDS}
        accounts={SAMPLE_ACCOUNTS}
        selectedId="crd-expired"
        onSelect={() => {}}
        now={refNow}
      />
    );
    expect(expiredHtml).toContain("Expirado");
    expect(expiredHtml).toContain("01/25");

    const stripErrorHtml = renderToStaticMarkup(
      <DashboardCardsStrip
        cards={[]}
        error="Serviço temporariamente indisponível."
        onRetry={() => {}}
      />
    );
    expect(stripErrorHtml).toContain("Erro ao carregar cartões");
    expect(stripErrorHtml).toContain("Tentar novamente");
  });
});

describe("Recipient Selection, Validation & Premium Payment UI", () => {
  it("filters beneficiaries accurately and derives recent recipients strictly from user history + favorites", () => {
    const byCountry = filterBeneficiaries(SAMPLE_BENEFICIARIES, "moçambique");
    expect(byCountry).toHaveLength(1);
    expect(byCountry[0].name).toBe("Mateus Macamo");

    const empty = filterBeneficiaries(SAMPLE_BENEFICIARIES, "inexistente");
    expect(empty).toHaveLength(0);

    const txs: TransactionRecord[] = [
      {
        id: "tx-recent-1",
        reference: "WLK-TRF-1",
        userId: "u-1",
        accountId: "acc-mzn",
        currency: "MZN",
        direction: "debit",
        type: "transfer_out",
        status: "completed",
        amountMinor: 10000,
        feeMinor: 50,
        category: "Transferências",
        title: "Transferência para Mateus Macamo",
        counterpartyName: "Mateus Macamo",
        description: null,
        cardId: null,
        fxQuoteId: null,
        fxRateApplied: null,
        isSimulated: true,
        metadata: { beneficiaryId: "ben-2" },
        createdAt: "2026-11-28T12:00:00.000Z",
        updatedAt: "2026-11-28T12:00:00.000Z",
      },
    ];

    const recent = getRecentBeneficiaries(SAMPLE_BENEFICIARIES, txs);
    // Mateus comes first (actual recent transfer), followed by Sofia (saved favorite)
    expect(recent.map((b) => b.id)).toEqual(["ben-2", "ben-1"]);

    // Never fabricates recipients when user has none
    expect(getRecentBeneficiaries([], txs)).toEqual([]);
  });

  it("rejects invalid amounts, insufficient balances, invalid recipients, and cross-currency own-account transfers", () => {
    const zeroAmount = validateTransferDraft({
      kind: "beneficiary",
      fromAccount: SAMPLE_ACCOUNTS[0],
      beneficiary: SAMPLE_BENEFICIARIES[0],
      amountInput: "0,00",
      description: "",
    });
    expect(zeroAmount.valid).toBe(false);
    expect(zeroAmount.fieldErrors.amount).toMatch(/superior a zero/i);

    const malformedAmount = validateTransferDraft({
      kind: "beneficiary",
      fromAccount: SAMPLE_ACCOUNTS[0],
      beneficiary: SAMPLE_BENEFICIARIES[0],
      amountInput: "abc",
      description: "",
    });
    expect(malformedAmount.valid).toBe(false);
    expect(malformedAmount.fieldErrors.amount).toBeDefined();

    const overBalance = validateTransferDraft({
      kind: "beneficiary",
      fromAccount: SAMPLE_ACCOUNTS[0],
      beneficiary: SAMPLE_BENEFICIARIES[0],
      amountInput: "9999,00",
      description: "",
    });
    expect(overBalance.valid).toBe(false);
    expect(overBalance.fieldErrors.amount).toMatch(/insuficiente/i);

    const missingRecipient = validateTransferDraft({
      kind: "beneficiary",
      fromAccount: SAMPLE_ACCOUNTS[0],
      beneficiary: undefined,
      amountInput: "50,00",
      description: "",
    });
    expect(missingRecipient.valid).toBe(false);
    expect(missingRecipient.fieldErrors.destination).toBeDefined();

    const crossCurrencyOwn = validateTransferDraft({
      kind: "own_account",
      fromAccount: SAMPLE_ACCOUNTS[0],
      toAccount: SAMPLE_ACCOUNTS[1],
      amountInput: "50,00",
      description: "",
    });
    expect(crossCurrencyOwn.valid).toBe(false);
    expect(crossCurrencyOwn.fieldErrors.destination).toMatch(/Câmbio/i);

    const validPtTransfer = validateTransferDraft({
      kind: "beneficiary",
      fromAccount: SAMPLE_ACCOUNTS[0],
      beneficiary: SAMPLE_BENEFICIARIES[0],
      amountInput: "250,00",
      description: "Renda",
    });
    expect(validPtTransfer.valid).toBe(true);
    expect(validPtTransfer.amountMinor).toBe(25000);
    expect(validPtTransfer.feeMinor).toBe(0);
    expect(validPtTransfer.totalDebitMinor).toBe(25000);

    const intlFee = estimateTransferFeeClient({
      kind: "beneficiary",
      currency: "EUR",
      amountMinor: 100000,
      beneficiaryCountry: "Moçambique",
    });
    expect(intlFee.feeMinor).toBe(150); // 0.15% of 1000.00 EUR

    // Service payment validation
    const invalidPay = validateServicePaymentDraft({
      account: SAMPLE_ACCOUNTS[0],
      merchantName: "E",
      serviceRef: "1",
      amountInput: "2000,00",
      scheduleMode: "now",
      nextRunAt: "",
    });
    expect(invalidPay.valid).toBe(false);
    expect(invalidPay.fieldErrors.merchantName).toBeDefined();
    expect(invalidPay.fieldErrors.serviceRef).toBeDefined();
    expect(invalidPay.fieldErrors.amount).toMatch(/insuficiente/i);
  });

  it("renders accessible TransferFlow & PaymentReceiptView (completed and uncertain timeout)", () => {
    const flowHtml = renderToStaticMarkup(
      <TransferFlow
        accounts={SAMPLE_ACCOUNTS}
        beneficiaries={SAMPLE_BENEFICIARIES}
        recentTransfers={[]}
        dailyTransferLimitMinor={500000}
      />
    );
    expect(flowHtml).toContain("1. Destinatário");
    expect(flowHtml).toContain("2. Montante");
    expect(flowHtml).toContain("3. Rever");
    expect(flowHtml).toContain("4. Resultado");
    expect(flowHtml).toContain("Sofia Almeida");
    // The flow now opens on the recipient picker; the amount keypad is step 2.
    expect(flowHtml).toContain('id="trf-recipient-search"');

    const receiptDone = renderToStaticMarkup(
      <PaymentReceiptView
        status="completed"
        title="Transferência confirmada"
        message="Transferência confirmada e registada no ledger (Modo Demo)."
        reference="WLK-TRF-202601"
        transactionId="tx-123"
        amountMinor={25000}
        feeMinor={0}
        currency="EUR"
        recipientName="Sofia Almeida"
        createdAt="2026-11-29T12:00:00.000Z"
        onViewDetail={() => {}}
        onNewOperation={() => {}}
      />
    );
    expect(receiptDone).toContain("Transferência confirmada");
    expect(receiptDone).toContain("WLK-TRF-202601");
    expect(receiptDone).toContain("250,00 EUR");
    expect(receiptDone).toContain("Sofia Almeida");

    const receiptTimeout = renderToStaticMarkup(
      <PaymentReceiptView
        status="pending"
        uncertainTimeout={true}
        message="Timeout simulado. Reconcilia antes de reenviar."
        reference="WLK-TRF-TIMEOUT"
        transactionId="tx-456"
        amountMinor={10000}
        currency="EUR"
        recipientName="Sofia Almeida"
        createdAt="2026-11-29T12:00:00.000Z"
        onReconcileSettle={() => {}}
        onCancelPending={() => {}}
      />
    );
    expect(receiptTimeout).toContain("Reconciliação necessária");
    expect(receiptTimeout).toContain("Reconciliar e liquidar");
    expect(receiptTimeout).not.toContain("Transferência confirmada");
  });
});

describe("Network Failure, Timeout Safety & Session Expiration Classification", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("classifies 401 session expiry, network errors, and client AbortError timeouts honestly without auto-retrying", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "Não autenticado." }), {
          status: 401,
          headers: { "content-type": "application/json" },
        })
      );

    const expired = await fetchJsonWithTimeout("/api/cards");
    expect(expired.ok).toBe(false);
    if (!expired.ok) {
      expect(expired.sessionExpired).toBe(true);
      expect(expired.status).toBe(401);
    }
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Network failure (TypeError) -> single call, NO auto retry
    fetchSpy.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const netFail = await fetchJsonWithTimeout("/api/transfers", {
      method: "POST",
    });
    expect(netFail.ok).toBe(false);
    if (!netFail.ok) {
      expect(netFail.isNetworkError).toBe(true);
      expect(netFail.isTimeout).toBe(false);
    }
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    // Client timeout (AbortError) -> classified as uncertain timeout, single call
    fetchSpy.mockRejectedValueOnce(
      new DOMException("The operation was aborted.", "AbortError")
    );
    const timedOut = await fetchJsonWithTimeout("/api/transfers", {
      method: "POST",
    });
    expect(timedOut.ok).toBe(false);
    if (!timedOut.ok) {
      expect(timedOut.isTimeout).toBe(true);
      expect(timedOut.error).toMatch(/idempotência/i);
    }
    expect(fetchSpy).toHaveBeenCalledTimes(3);
  });
});

describe("End-to-End API Security — Idempotency Lookup, Double-Click Protection, History Sync, User Isolation & Expired Sessions", () => {
  beforeEach(() => {
    process.env.WALK_DB_PATH = ":memory:";
    resetDbConnectionForTests();
    resetRateLimitsForTests();
  });

  it("prevents duplicate debits on double confirmation, supports read-only idempotency lookup, updates history, isolates users, and rejects expired sessions", async () => {
    const userA = registerUser({
      fullName: "Carlos Silva",
      email: "carlos@walk.test",
      password: "WalkPassword2026!",
      country: "Portugal",
      ipAddress: "127.0.0.1",
      userAgent: "Vitest",
    });
    const userB = registerUser({
      fullName: "Inês Costa",
      email: "ines@walk.test",
      password: "WalkPassword2026!",
      country: "Portugal",
      ipAddress: "127.0.0.1",
      userAgent: "Vitest",
    });

    creditSyntheticDemoFunds({
      userId: userA.user.id,
      currency: "EUR",
      amountMinor: 200000, // 2.000,00 EUR
    });
    creditSyntheticDemoFunds({
      userId: userB.user.id,
      currency: "EUR",
      amountMinor: 100000,
    });

    const accA = getUserAccounts(userA.user.id).find(
      (a) => a.currency === "EUR"
    )!;
    const benA = createBeneficiary({
      userId: userA.user.id,
      name: "Mariana Lopes",
      bankName: "ActivoBank",
      accountIdentifier: "PT50002300004567890123456",
      currency: "EUR",
      country: "Portugal",
      isFavorite: true,
    });
    const cardA = createUserCard({
      userId: userA.user.id,
      accountId: accA.id,
      label: "Cartão Carlos",
      tier: "walk_dark",
      kind: "virtual",
      material: "matte_titanium",
      accent: "emerald",
      monthlyLimitMinor: 150000,
      dailyLimitMinor: 50000,
    });

    // 1. User A submits a transfer twice with same Idempotency-Key (simulating double-click)
    const idemKey = "trf-double-click-001";
    const firstRes = await postTransfer(
      makeReq("http://localhost:3000/api/transfers", {
        method: "POST",
        token: userA.sessionToken,
        headers: { "idempotency-key": idemKey },
        body: {
          kind: "beneficiary",
          fromAccountId: accA.id,
          beneficiaryId: benA.id,
          amountMinor: 30000,
          description: "Serviço design",
          demoScenario: "success",
        },
      })
    );
    expect(firstRes.status).toBe(200);
    const firstJson = await firstRes.json();
    expect(firstJson.result.status).toBe("completed");
    expect(firstJson.result.replayedFromIdempotency).toBe(false);

    const secondRes = await postTransfer(
      makeReq("http://localhost:3000/api/transfers", {
        method: "POST",
        token: userA.sessionToken,
        headers: { "idempotency-key": idemKey },
        body: {
          kind: "beneficiary",
          fromAccountId: accA.id,
          beneficiaryId: benA.id,
          amountMinor: 30000,
          description: "Serviço design",
          demoScenario: "success",
        },
      })
    );
    expect(secondRes.status).toBe(200);
    const secondJson = await secondRes.json();
    expect(secondJson.result.replayedFromIdempotency).toBe(true);
    expect(secondJson.result.transactionId).toBe(firstJson.result.transactionId);

    // Balance debited ONCE (2000.00 - 300.00 = 1700.00 EUR) & history updated
    const accAAfter = getUserAccounts(userA.user.id).find(
      (a) => a.currency === "EUR"
    )!;
    expect(accAAfter.balanceMinor).toBe(170000);
    const historyA = listUserTransactions(userA.user.id, { page: 1, pageSize: 10 });
    expect(
      historyA.items.some((t) => t.id === firstJson.result.transactionId)
    ).toBe(true);
    expect(getDashboardAnalytics(userA.user.id, "EUR", 30).totalBalanceDisplayMinor).toBe(
      170000
    );

    // 2. Timeout scenario -> HTTP 202 pending, then read-only idempotency lookup + reconciliation
    const timeoutKey = "trf-timeout-lookup-002";
    const timeoutRes = await postTransfer(
      makeReq("http://localhost:3000/api/transfers", {
        method: "POST",
        token: userA.sessionToken,
        headers: { "idempotency-key": timeoutKey },
        body: {
          kind: "beneficiary",
          fromAccountId: accA.id,
          beneficiaryId: benA.id,
          amountMinor: 10000,
          description: "Teste timeout",
          demoScenario: "timeout_reconcile",
        },
      })
    );
    expect(timeoutRes.status).toBe(202);
    const timeoutJson = await timeoutRes.json();
    expect(timeoutJson.result.status).toBe("pending");
    expect(timeoutJson.result.uncertainTimeout).toBe(true);

    // Read-only status lookup by User A finds the pending transfer
    const lookupA = await getTransferStatus(
      makeReq(
        `http://localhost:3000/api/transfers?idempotencyKey=${timeoutKey}`,
        { token: userA.sessionToken }
      )
    );
    expect(lookupA.status).toBe(200);
    const lookupAJson = await lookupA.json();
    expect(lookupAJson.found).toBe(true);
    expect(lookupAJson.result.status).toBe("pending");

    // User B CANNOT inspect User A's idempotency key!
    const lookupB = await getTransferStatus(
      makeReq(
        `http://localhost:3000/api/transfers?idempotencyKey=${timeoutKey}`,
        { token: userB.sessionToken }
      )
    );
    expect(lookupB.status).toBe(200);
    const lookupBJson = await lookupB.json();
    expect(lookupBJson.found).toBe(false);
    expect(lookupBJson.result).toBeNull();

    // User B CANNOT reconcile/cancel User A's pending transfer!
    const hijackResolve = await postResolveTransfer(
      makeReq(
        `http://localhost:3000/api/transfers/${timeoutJson.result.transactionId}/resolve`,
        {
          method: "POST",
          token: userB.sessionToken,
          body: { action: "cancel" },
        }
      ),
      { params: Promise.resolve({ id: timeoutJson.result.transactionId }) }
    );
    expect(hijackResolve.status).toBe(404);

    // User A cancels pending transfer -> lookup reflects live "cancelled" status
    const cancelA = await postResolveTransfer(
      makeReq(
        `http://localhost:3000/api/transfers/${timeoutJson.result.transactionId}/resolve`,
        {
          method: "POST",
          token: userA.sessionToken,
          body: { action: "cancel" },
        }
      ),
      { params: Promise.resolve({ id: timeoutJson.result.transactionId }) }
    );
    expect(cancelA.status).toBe(200);

    const lookupAfterCancel = await getTransferStatus(
      makeReq(
        `http://localhost:3000/api/transfers?idempotencyKey=${timeoutKey}`,
        { token: userA.sessionToken }
      )
    );
    const lookupAfterCancelJson = await lookupAfterCancel.json();
    expect(lookupAfterCancelJson.result.status).toBe("cancelled");

    // 3. Service payment + read-only idempotency lookup
    const payKey = "pay-idem-003";
    const payRes = await postPayment(
      makeReq("http://localhost:3000/api/payments", {
        method: "POST",
        token: userA.sessionToken,
        headers: { "idempotency-key": payKey },
        body: {
          accountId: accA.id,
          merchantName: "EDP Comercial",
          serviceRef: "ENT 20174 REF 111222333",
          category: "Habitação",
          amountMinor: 5000,
          scheduleMode: "now",
          frequency: "once",
        },
      })
    );
    expect(payRes.status).toBe(201);
    const payLookupA = await getPayments(
      makeReq(`http://localhost:3000/api/payments?idempotencyKey=${payKey}`, {
        token: userA.sessionToken,
      })
    );
    expect((await payLookupA.json()).found).toBe(true);
    const payLookupB = await getPayments(
      makeReq(`http://localhost:3000/api/payments?idempotencyKey=${payKey}`, {
        token: userB.sessionToken,
      })
    );
    expect((await payLookupB.json()).found).toBe(false);

    // 4. Card isolation: User B cannot view or mutate User A's card
    const cardsBRes = await getCards(
      makeReq("http://localhost:3000/api/cards", { token: userB.sessionToken })
    );
    expect((await cardsBRes.json()).cards).toHaveLength(0);

    const patchHijack = await patchCard(
      makeReq(`http://localhost:3000/api/cards/${cardA.id}`, {
        method: "PATCH",
        token: userB.sessionToken,
        body: { status: "frozen" },
      }),
      { params: Promise.resolve({ id: cardA.id }) }
    );
    expect(patchHijack.status).toBe(403);

    // 5. Revoked / expired session returns 401 across cards, transfers, and payments
    revokeSessionByRawToken(userA.sessionToken);
    const expiredCards = await getCards(
      makeReq("http://localhost:3000/api/cards", { token: userA.sessionToken })
    );
    expect(expiredCards.status).toBe(401);

    const expiredTransfer = await postTransfer(
      makeReq("http://localhost:3000/api/transfers", {
        method: "POST",
        token: userA.sessionToken,
        body: {
          kind: "beneficiary",
          fromAccountId: accA.id,
          beneficiaryId: benA.id,
          amountMinor: 1000,
        },
      })
    );
    expect(expiredTransfer.status).toBe(401);

    // Global double-entry ledger invariant MUST hold strictly
    expect(verifyGlobalLedgerInvariant().balanced).toBe(true);
  });
});
