import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET as getTransactionDetailRoute } from "@/app/api/transactions/[id]/route";
import { GET as getTransactionsRoute } from "@/app/api/transactions/route";
import { POST as postResolveTransferRoute } from "@/app/api/transfers/[id]/resolve/route";
import { TransactionDetailModal } from "@/components/app/TransactionDetailModal";
import { getDb, resetDbConnectionForTests } from "@/lib/db";
import {
  DEMO_USER_EMAIL,
  DEMO_USER_PASSWORD,
  ensureDemoSeeded,
} from "@/lib/db/seed";
import { resetRateLimitsForTests } from "@/lib/security/rate-limit";
import {
  authenticateUser,
  registerUser,
  revokeSessionByRawToken,
  SESSION_COOKIE_NAME,
} from "@/lib/services/auth.service";
import {
  createPersistedFxQuote,
  executeFxQuote,
} from "@/lib/services/fx.service";
import {
  creditSyntheticDemoFunds,
  getTransactionDetailWithLedger,
  getUserAccounts,
  listUserTransactions,
  verifyGlobalLedgerInvariant,
} from "@/lib/services/ledger.service";
import { createTransfer } from "@/lib/services/transfer.service";
import { createBeneficiary } from "@/lib/services/user.service";
import {
  buildSupportHrefForTransaction,
  buildTransactionReceiptText,
  buildTransactionSharePayload,
  classifyTransactionFetchError,
  formatDateWithTimezonePt,
  formatTransactionTypeLabel,
  getTransactionStatusVisual,
  isValidTransactionDetailPayload,
  TransactionDetailFetcher,
} from "@/lib/transaction-detail";
import type { TransactionDetailPayload } from "@/lib/types";

function makeReq(
  url: string,
  opts: {
    method?: string;
    token?: string;
    body?: unknown;
  } = {}
): NextRequest {
  const headers: Record<string, string> = {
    origin: "http://localhost:3000",
    host: "localhost:3000",
  };
  if (opts.token) {
    headers.cookie = `${SESSION_COOKIE_NAME}=${opts.token}`;
  }
  if (opts.body !== undefined) {
    headers["content-type"] = "application/json";
  }
  return new NextRequest(url, {
    method: opts.method ?? "GET",
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
}

describe("Detalhe Inteligente de Movimentos Financeiros — Integridade, Segurança e UX", () => {
  beforeEach(() => {
    process.env.WALK_DB_PATH = ":memory:";
    resetDbConnectionForTests();
    resetRateLimitsForTests();
  });

  afterEach(() => {
    resetDbConnectionForTests();
    resetRateLimitsForTests();
    delete process.env.WALK_DB_PATH;
  });

  it("1 & 2. abre e devolve o detalhe canónico real de um movimento válido — inclusive após cold-start isolado (causa raiz de 'Movimento não encontrado')", async () => {
    // Container A: login demo user and list movements
    ensureDemoSeeded();
    const session = authenticateUser({
      email: DEMO_USER_EMAIL,
      password: DEMO_USER_PASSWORD,
      rememberMe: false,
      ipAddress: "127.0.0.1",
      userAgent: "Vitest",
    });

    const listRes = await getTransactionsRoute(
      makeReq("http://localhost:3000/api/transactions?pageSize=25", {
        token: session.sessionToken,
      })
    );
    expect(listRes.status).toBe(200);
    const listData = await listRes.json();
    expect(listData.items.length).toBeGreaterThanOrEqual(20);
    const selectedTx = listData.items[0];
    expect(selectedTx.id).toMatch(/^tx_walk_demo_\d+$/);

    // Simulate Container B cold-start (fresh isolated serverless /tmp SQLite instance!)
    resetDbConnectionForTests();

    const detailRes = await getTransactionDetailRoute(
      makeReq(`http://localhost:3000/api/transactions/${selectedTx.id}`, {
        token: session.sessionToken,
      }),
      { params: Promise.resolve({ id: selectedTx.id }) }
    );

    expect(detailRes.status).toBe(200);
    expect(detailRes.headers.get("cache-control")).toBe("private, no-store");

    const detail = (await detailRes.json()) as TransactionDetailPayload;
    expect(isValidTransactionDetailPayload(detail, selectedTx.id)).toBe(true);
    expect(detail.transaction.id).toBe(selectedTx.id);
    expect(detail.transaction.reference).toBe(selectedTx.reference);
    expect(detail.transaction.amountMinor).toBe(selectedTx.amountMinor);
    expect(detail.transaction.currency).toBe(selectedTx.currency);
    expect(detail.account).not.toBeNull();
    expect(detail.account?.accountLabel).toContain(selectedTx.currency);
    expect(detail.account?.maskedNumber).toContain("••••");
    expect(detail.ledgerEntries.length).toBeGreaterThanOrEqual(2);
    expect(detail.completedAt).toBe(detail.transaction.updatedAt);
  });

  it("3. trata corretamente um ID inexistente e um ID malformado sem mascarar o tipo de erro", async () => {
    const reg = registerUser({
      fullName: "Inês Costa",
      email: "ines.costa@walk.test",
      password: "PasswordSegura123!",
      country: "Portugal",
      ipAddress: "127.0.0.1",
      userAgent: "Vitest",
    });

    const notFoundRes = await getTransactionDetailRoute(
      makeReq("http://localhost:3000/api/transactions/tx_inexistente_999", {
        token: reg.sessionToken,
      }),
      { params: Promise.resolve({ id: "tx_inexistente_999" }) }
    );
    expect(notFoundRes.status).toBe(404);
    const notFoundBody = await notFoundRes.json();
    expect(notFoundBody.code).toBe("TRANSACTION_NOT_FOUND");

    const classifiedNotFound = classifyTransactionFetchError({
      status: notFoundRes.status,
      code: notFoundBody.code,
      serverMessage: notFoundBody.error,
    });
    expect(classifiedNotFound.kind).toBe("not_found");
    expect(classifiedNotFound.title).toBe("Movimento indisponível");
    expect(classifiedNotFound.canRetry).toBe(true);

    // Invalid / malicious ID format rejected with 400
    const badIdRes = await getTransactionDetailRoute(
      makeReq("http://localhost:3000/api/transactions/bad$id!", {
        token: reg.sessionToken,
      }),
      { params: Promise.resolve({ id: "bad$id!" }) }
    );
    expect(badIdRes.status).toBe(400);
    const badIdBody = await badIdRes.json();
    expect(badIdBody.code).toBe("INVALID_TRANSACTION_ID");
  });

  it("4. trata falha de rede separadamente de movimento inexistente", async () => {
    const fetcher = new TransactionDetailFetcher(async () => {
      throw new TypeError("Failed to fetch");
    });

    const outcome = await fetcher.load("tx_walk_demo_1001");
    expect(outcome.status).toBe("error");
    if (outcome.status === "error") {
      expect(outcome.error.kind).toBe("network");
      expect(outcome.error.title).toBe("Sem ligação ao servidor");
      expect(outcome.error.title).not.toContain("não encontrado");
      expect(outcome.error.canRetry).toBe(true);
      expect(outcome.error.requiresReauth).toBe(false);
    }
  });

  it("5. trata sessão expirada (401) e acesso não autorizado (403) de forma distinta", async () => {
    const reg = registerUser({
      fullName: "Nuno Alves",
      email: "nuno.alves@walk.test",
      password: "PasswordSegura123!",
      country: "Portugal",
      ipAddress: "127.0.0.1",
      userAgent: "Vitest",
    });
    const tx = creditSyntheticDemoFunds({
      userId: reg.user.id,
      currency: "EUR",
      amountMinor: 5000,
    });

    // Revoke session to simulate expiration
    revokeSessionByRawToken(reg.sessionToken);

    const expiredRes = await getTransactionDetailRoute(
      makeReq(`http://localhost:3000/api/transactions/${tx.id}`, {
        token: reg.sessionToken,
      }),
      { params: Promise.resolve({ id: tx.id }) }
    );
    expect(expiredRes.status).toBe(401);
    const expiredBody = await expiredRes.json();
    expect(expiredBody.code).toBe("SESSION_EXPIRED");

    const fetcher401 = new TransactionDetailFetcher(async () => ({
      ok: false,
      status: 401,
      json: async () => expiredBody,
    }));
    const outcome401 = await fetcher401.load(tx.id);
    expect(outcome401.status).toBe("error");
    if (outcome401.status === "error") {
      expect(outcome401.error.kind).toBe("session_expired");
      expect(outcome401.error.title).toBe("Sessão expirada");
      expect(outcome401.error.requiresReauth).toBe(true);
    }

    const fetcher403 = new TransactionDetailFetcher(async () => ({
      ok: false,
      status: 403,
      json: async () => ({ error: "Acesso recusado", code: "FORBIDDEN" }),
    }));
    const outcome403 = await fetcher403.load(tx.id);
    expect(outcome403.status).toBe("error");
    if (outcome403.status === "error") {
      expect(outcome403.error.kind).toBe("unauthorized");
      expect(outcome403.error.title).toBe("Acesso não autorizado");
      expect(outcome403.error.canRetry).toBe(false);
    }
  });

  it("6. impede o acesso ou manipulação de movimentos pertencentes a outro utilizador", async () => {
    const userA = registerUser({
      fullName: "Alice Ferreira",
      email: "alice.tx@walk.test",
      password: "PasswordSegura123!",
      country: "Portugal",
      ipAddress: "127.0.0.1",
      userAgent: "Vitest",
    });
    const userB = registerUser({
      fullName: "Bruno Silva",
      email: "bruno.tx@walk.test",
      password: "PasswordSegura123!",
      country: "Portugal",
      ipAddress: "127.0.0.1",
      userAgent: "Vitest",
    });

    creditSyntheticDemoFunds({
      userId: userA.user.id,
      currency: "EUR",
      amountMinor: 100000,
    });
    const accA = getUserAccounts(userA.user.id).find((a) => a.currency === "EUR")!;
    const benA = createBeneficiary({
      userId: userA.user.id,
      name: "Carlos Destino",
      bankName: "Banco Demo",
      accountIdentifier: "PT500010000099999999999",
      currency: "EUR",
      country: "Portugal",
    });
    const pendingTxA = createTransfer({
      userId: userA.user.id,
      kind: "beneficiary",
      fromAccountId: accA.id,
      beneficiaryId: benA.id,
      amountMinor: 15000,
      demoScenario: "pending",
    });

    // User B tries to read User A's transaction via API
    const hijackReadRes = await getTransactionDetailRoute(
      makeReq(`http://localhost:3000/api/transactions/${pendingTxA.transactionId}`, {
        token: userB.sessionToken,
      }),
      { params: Promise.resolve({ id: pendingTxA.transactionId }) }
    );
    expect(hijackReadRes.status).toBe(404);
    const readText = await hijackReadRes.text();
    expect(readText).not.toContain("Carlos Destino");
    expect(readText).not.toContain(pendingTxA.reference);

    // User B tries to cancel/settle User A's pending transfer
    const hijackResolveRes = await postResolveTransferRoute(
      makeReq(
        `http://localhost:3000/api/transfers/${pendingTxA.transactionId}/resolve`,
        {
          method: "POST",
          token: userB.sessionToken,
          body: { action: "cancel" },
        }
      ),
      { params: Promise.resolve({ id: pendingTxA.transactionId }) }
    );
    expect(hijackResolveRes.status).toBe(404);

    // User A's transaction remains untouched and pending
    const stillPending = getTransactionDetailWithLedger(
      userA.user.id,
      pendingTxA.transactionId
    );
    expect(stillPending?.transaction.status).toBe("pending");
  });

  it("7 & 8. evita condições de corrida (resposta antiga não substitui seleção recente) e limpa corretamente ao fechar e reabrir", async () => {
    const reg = registerUser({
      fullName: "Marta Dias",
      email: "marta.race@walk.test",
      password: "PasswordSegura123!",
      country: "Portugal",
      ipAddress: "127.0.0.1",
      userAgent: "Vitest",
    });

    const txA = creditSyntheticDemoFunds({
      userId: reg.user.id,
      currency: "EUR",
      amountMinor: 11100,
      note: "Movimento A",
    });
    const txB = creditSyntheticDemoFunds({
      userId: reg.user.id,
      currency: "USD",
      amountMinor: 22200,
      note: "Movimento B",
    });

    const detailA = getTransactionDetailWithLedger(reg.user.id, txA.id)!;
    const detailB = getTransactionDetailWithLedger(reg.user.id, txB.id)!;

    let resolveA!: () => void;
    let resolveB!: () => void;
    let callCount = 0;

    const fetcher = new TransactionDetailFetcher(async (url) => {
      callCount += 1;
      if (url.includes(txA.id)) {
        await new Promise<void>((r) => {
          resolveA = r;
        });
        return { ok: true, status: 200, json: async () => detailA };
      }
      await new Promise<void>((r) => {
        resolveB = r;
      });
      return { ok: true, status: 200, json: async () => detailB };
    });

    // User clicks A, then rapidly clicks B before A responds
    const promiseA = fetcher.load(txA.id);
    const promiseB = fetcher.load(txB.id);

    // B finishes first, then A arrives late
    resolveB();
    const outcomeB = await promiseB;
    expect(outcomeB.status).toBe("ok");
    if (outcomeB.status === "ok") {
      expect(outcomeB.data.transaction.id).toBe(txB.id);
    }

    resolveA();
    const outcomeA = await promiseA;
    expect(outcomeA.status).toBe("stale"); // Slow response from A MUST be discarded!

    // Close panel -> reset cancels/invalidates any state; reopen same tx fetches fresh
    fetcher.reset();
    const promiseReopen = fetcher.load(txB.id);
    resolveB();
    const outcomeReopen = await promiseReopen;
    expect(outcomeReopen.status).toBe("ok");
    expect(callCount).toBe(3);
  });

  it("9. evita pedidos GET duplicados em cliques rápidos e bloqueia submissões duplicadas na liquidação sem duplicar ledger", async () => {
    const reg = registerUser({
      fullName: "Tiago Rocha",
      email: "tiago.dup@walk.test",
      password: "PasswordSegura123!",
      country: "Portugal",
      ipAddress: "127.0.0.1",
      userAgent: "Vitest",
    });
    creditSyntheticDemoFunds({
      userId: reg.user.id,
      currency: "EUR",
      amountMinor: 80000,
    });
    const acc = getUserAccounts(reg.user.id).find((a) => a.currency === "EUR")!;
    const ben = createBeneficiary({
      userId: reg.user.id,
      name: "Rita Lopes",
      bankName: "Banco Demo",
      accountIdentifier: "PT500010000011112222333",
      currency: "EUR",
      country: "Portugal",
    });
    const pendingTx = createTransfer({
      userId: reg.user.id,
      kind: "beneficiary",
      fromAccountId: acc.id,
      beneficiaryId: ben.id,
      amountMinor: 20000,
      demoScenario: "pending",
    });
    const detail = getTransactionDetailWithLedger(
      reg.user.id,
      pendingTx.transactionId
    )!;

    // 1) Duplicate GET deduplication while in-flight
    let release!: () => void;
    const fetchSpy = vi.fn(async () => {
      await new Promise<void>((r) => {
        release = r;
      });
      return { ok: true, status: 200, json: async () => detail };
    });
    const fetcher = new TransactionDetailFetcher(fetchSpy);
    const p1 = fetcher.load(pendingTx.transactionId);
    const p2 = fetcher.load(pendingTx.transactionId);
    expect(await p2).toEqual({ status: "deduped" });
    release();
    const r1 = await p1;
    expect(r1.status).toBe("ok");
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // 2) Duplicate POST resolve (settle twice) -> second MUST be rejected with 409 and never double-debit
    const firstResolve = await postResolveTransferRoute(
      makeReq(
        `http://localhost:3000/api/transfers/${pendingTx.transactionId}/resolve`,
        {
          method: "POST",
          token: reg.sessionToken,
          body: { action: "settle" },
        }
      ),
      { params: Promise.resolve({ id: pendingTx.transactionId }) }
    );
    expect(firstResolve.status).toBe(200);

    const secondResolve = await postResolveTransferRoute(
      makeReq(
        `http://localhost:3000/api/transfers/${pendingTx.transactionId}/resolve`,
        {
          method: "POST",
          token: reg.sessionToken,
          body: { action: "settle" },
        }
      ),
      { params: Promise.resolve({ id: pendingTx.transactionId }) }
    );
    expect(secondResolve.status).toBe(409);

    // Exact balance after single settlement: 800.00 - 200.00 = 600.00 EUR
    const updatedAcc = getUserAccounts(reg.user.id).find(
      (a) => a.currency === "EUR"
    )!;
    expect(updatedAcc.balanceMinor).toBe(60000);
    expect(verifyGlobalLedgerInvariant().balanced).toBe(true);
  });

  it("10, 11, 12 & 13. apresenta corretamente estados (pendente, falhado, concluído), conversões FX reais, moedas, comprovativo/partilha e oculta ações não suportadas", () => {
    const reg = registerUser({
      fullName: "Beatriz Matos",
      email: "beatriz.fx@walk.test",
      password: "PasswordSegura123!",
      country: "Portugal",
      ipAddress: "127.0.0.1",
      userAgent: "Vitest",
    });

    creditSyntheticDemoFunds({
      userId: reg.user.id,
      currency: "EUR",
      amountMinor: 150000,
    });
    creditSyntheticDemoFunds({
      userId: reg.user.id,
      currency: "MZN",
      amountMinor: 2500000,
    });
    const eurAcc = getUserAccounts(reg.user.id).find((a) => a.currency === "EUR")!;
    const ben = createBeneficiary({
      userId: reg.user.id,
      name: "Diogo Mendes",
      bankName: "Banco Demo PT",
      accountIdentifier: "PT500010000055556666777",
      currency: "EUR",
      country: "Portugal",
    });

    // Pending transfer
    const pendingRes = createTransfer({
      userId: reg.user.id,
      kind: "beneficiary",
      fromAccountId: eurAcc.id,
      beneficiaryId: ben.id,
      amountMinor: 10000,
      demoScenario: "pending",
    });
    const pendingDetail = getTransactionDetailWithLedger(
      reg.user.id,
      pendingRes.transactionId
    )!;
    expect(pendingDetail.transaction.status).toBe("pending");
    expect(pendingDetail.completedAt).toBeNull();
    expect(pendingDetail.capabilities.canSettle).toBe(true);
    expect(pendingDetail.capabilities.canCancel).toBe(true);
    expect(pendingDetail.capabilities.canFail).toBe(true);
    expect(pendingDetail.capabilities.canViewBeneficiary).toBe(true);
    expect(pendingDetail.capabilities.canRetry).toBe(false);
    expect(pendingDetail.fxConversion).toBeNull();

    // Failed transfer
    const failedRes = createTransfer({
      userId: reg.user.id,
      kind: "beneficiary",
      fromAccountId: eurAcc.id,
      beneficiaryId: ben.id,
      amountMinor: 12500,
      demoScenario: "fail",
    });
    const failedDetail = getTransactionDetailWithLedger(
      reg.user.id,
      failedRes.transactionId
    )!;
    expect(failedDetail.transaction.status).toBe("failed");
    expect(failedDetail.failureReason).toContain("recusada");
    expect(failedDetail.capabilities.canSettle).toBe(false);
    expect(failedDetail.capabilities.canCancel).toBe(false);
    expect(failedDetail.capabilities.canRetry).toBe(true);
    expect(failedDetail.capabilities.retryHref).toBe("/app/transferencias");

    // Completed FX conversion EUR -> USD with real quote details
    const quote = createPersistedFxQuote({
      userId: reg.user.id,
      fromCurrency: "EUR",
      toCurrency: "USD",
      sourceAmountMinor: 25000,
    });
    const fxOutcome = executeFxQuote({
      userId: reg.user.id,
      quoteId: quote.id,
    });
    const fxDetail = getTransactionDetailWithLedger(
      reg.user.id,
      fxOutcome.debitTransactionId
    )!;
    expect(fxDetail.transaction.status).toBe("completed");
    expect(fxDetail.fxConversion).not.toBeNull();
    expect(fxDetail.fxConversion?.fromCurrency).toBe("EUR");
    expect(fxDetail.fxConversion?.toCurrency).toBe("USD");
    expect(fxDetail.fxConversion?.sourceAmountMinor).toBe(25000);
    expect(fxDetail.fxConversion?.receiveAmountMinor).toBe(
      fxOutcome.creditedMinor
    );
    expect(fxDetail.capabilities.canSettle).toBe(false);
    expect(fxDetail.capabilities.canCancel).toBe(false);
    expect(fxDetail.capabilities.canViewBeneficiary).toBe(false);
    expect(fxDetail.capabilities.canRetry).toBe(false);

    // Receipt, share & support links contain real references and conversion values
    const receipt = buildTransactionReceiptText(fxDetail, "Europe/Lisbon");
    expect(receipt).toContain(fxDetail.transaction.reference);
    expect(receipt).toContain("DETALHE DA CONVERSÃO CAMBIAL");
    expect(receipt).toContain("250,00 EUR");
    expect(receipt).toContain("USD");

    const share = buildTransactionSharePayload(fxDetail, "Europe/Lisbon");
    expect(share.title).toContain(fxDetail.transaction.reference);
    expect(share.text).toContain("-250,00 EUR");

    const supportHref = buildSupportHrefForTransaction(fxDetail);
    expect(supportHref).toContain("/app/ajuda?");
    expect(supportHref).toContain(encodeURIComponent(fxDetail.transaction.reference));

    // Currency & type/status formatting helpers
    expect(formatTransactionTypeLabel("fx_conversion")).toBe("Câmbio multimoeda");
    expect(getTransactionStatusVisual("pending").label).toBe("Pendente");
    expect(getTransactionStatusVisual("failed").tone).toBe("danger");
    expect(formatDateWithTimezonePt(fxDetail.transaction.createdAt, "Europe/Lisbon")).toBeTruthy();

    // Multi-currency MZN detail check
    const mznList = listUserTransactions(reg.user.id, { currency: "MZN" });
    const mznDetail = getTransactionDetailWithLedger(
      reg.user.id,
      mznList.items[0].id
    )!;
    expect(mznDetail.transaction.currency).toBe("MZN");
    expect(mznDetail.transaction.direction).toBe("credit");
    expect(mznDetail.transaction.amountMinor).toBe(2500000);
    expect(mznDetail.fxConversion).toBeNull();
  });

  it("14. garante responsividade mobile/desktop (bottom sheet + drawer lateral) e atributos de acessibilidade no painel de detalhe", () => {
    ensureDemoSeeded();
    const db = getDb();
    const demoUser = db
      .prepare("SELECT id FROM users WHERE email = ?")
      .get(DEMO_USER_EMAIL) as { id: string };
    const sampleTx = listUserTransactions(demoUser.id, { pageSize: 1 }).items[0];

    const openHtml = renderToStaticMarkup(
      <TransactionDetailModal
        transactionId={sampleTx.id}
        previewTransaction={sampleTx}
        onClose={() => {}}
      />
    );

    // Dialog semantics & accessible close control
    expect(openHtml).toContain('role="dialog"');
    expect(openHtml).toContain('aria-modal="true"');
    expect(openHtml).toContain('aria-labelledby="tx-detail-sheet-title"');
    expect(openHtml).toContain("Detalhe do movimento");
    expect(openHtml).toContain('aria-label="Fechar detalhe do movimento"');
    expect(openHtml).toContain('aria-live="polite"');

    // Mobile bottom-sheet + safe area + internal scroll + desktop balanced drawer width
    expect(openHtml).toContain("rounded-t-[28px]");
    expect(openHtml).toContain("pb-safe");
    expect(openHtml).toContain("overscroll-contain");
    expect(openHtml).toContain("sm:max-w-[468px]");
    expect(openHtml).toContain("sm:rounded-l-[28px]");

    // Loading state renders immediately without blank flash
    expect(openHtml).toContain('data-testid="tx-detail-loading"');
    expect(openHtml).toContain(sampleTx.counterpartyName);

    // Closed state renders empty markup
    const closedHtml = renderToStaticMarkup(
      <TransactionDetailModal transactionId={null} onClose={() => {}} />
    );
    expect(closedHtml).toBe("");
  });

  it("15. confirma que abrir o detalhe de um movimento é estritamente read-only e não altera saldos nem registos no ledger", async () => {
    ensureDemoSeeded();
    const session = authenticateUser({
      email: DEMO_USER_EMAIL,
      password: DEMO_USER_PASSWORD,
      rememberMe: false,
      ipAddress: "127.0.0.1",
      userAgent: "Vitest",
    });

    const db = getDb();
    const beforeAccounts = getUserAccounts(session.user.id);
    const beforeTxCount = Number(
      (db.prepare("SELECT COUNT(*) AS c FROM transactions").get() as { c: number }).c
    );
    const beforeLedgerCount = Number(
      (db.prepare("SELECT COUNT(*) AS c FROM ledger_entries").get() as { c: number }).c
    );

    const list = listUserTransactions(session.user.id, { pageSize: 10 }).items;
    for (const tx of list.slice(0, 5)) {
      const res = await getTransactionDetailRoute(
        makeReq(`http://localhost:3000/api/transactions/${tx.id}`, {
          token: session.sessionToken,
        }),
        { params: Promise.resolve({ id: tx.id }) }
      );
      expect(res.status).toBe(200);
    }

    const afterAccounts = getUserAccounts(session.user.id);
    const afterTxCount = Number(
      (db.prepare("SELECT COUNT(*) AS c FROM transactions").get() as { c: number }).c
    );
    const afterLedgerCount = Number(
      (db.prepare("SELECT COUNT(*) AS c FROM ledger_entries").get() as { c: number }).c
    );

    expect(afterAccounts).toEqual(beforeAccounts);
    expect(afterTxCount).toBe(beforeTxCount);
    expect(afterLedgerCount).toBe(beforeLedgerCount);
    expect(verifyGlobalLedgerInvariant().balanced).toBe(true);
  });
});
