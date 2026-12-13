import type {
  CurrencyCode,
  TransactionStatus,
} from "../types";
import { generateId } from "../security/crypto";
import { generateReference } from "../utils";
import { convertForValuation } from "../fx-engine";
import { pgGetUserAccounts } from "./accounts.repository";
import { pgLogAuditEvent } from "./identity.repository";
import { queryPostgres, withPostgresTransaction } from "./postgres";
import type { TransferResult } from "../services/transfer.service";

type Row = Record<string, unknown>;

export function pgPreviewTransferFeeMinor(params: {
  kind: "beneficiary" | "own_account";
  currency: CurrencyCode;
  amountMinor: number;
  beneficiaryCountry?: string;
}): { feeMinor: number; explanation: string } {
  if (params.kind === "own_account") {
    return { feeMinor: 0, explanation: "Transferências entre contas próprias na mesma moeda são gratuitas." };
  }
  if (params.currency === "EUR" && (!params.beneficiaryCountry || params.beneficiaryCountry === "Portugal")) {
    return { feeMinor: 0, explanation: "Transferência SEPA padrão sem comissão (modo demo)." };
  }
  const feeMinor = Math.max(50, Math.ceil(params.amountMinor * 15 / 10_000));
  return { feeMinor, explanation: "Comissão transparente de 0,15% (mín. 0,50) para rede internacional simulada." };
}

export async function pgCreateTransfer(params: {
  userId: string;
  kind: "beneficiary" | "own_account";
  fromAccountId: string;
  toAccountId?: string;
  beneficiaryId?: string;
  amountMinor: number;
  description?: string;
  demoScenario?: "success" | "pending" | "timeout_reconcile" | "fail";
  idempotencyKey?: string | null;
}): Promise<TransferResult> {
  if (!Number.isSafeInteger(params.amountMinor) || params.amountMinor <= 0) {
    throw new Error("O montante da transferência deve ser superior a zero.");
  }

  const idempotencyKey = params.idempotencyKey?.trim() || null;
  const result = await withPostgresTransaction(async (client) => {
    if (idempotencyKey) {
      const cached = await client.query(
        `SELECT response_json FROM idempotency_keys
         WHERE user_id=$1 AND scope='transfer_create' AND idempotency_key=$2`,
        [params.userId, idempotencyKey]
      );
      if (cached.rows[0]?.response_json) {
        const replayed = JSON.parse(String(cached.rows[0].response_json)) as TransferResult;
        return { ...replayed, replayedFromIdempotency: true };
      }
    }

    const userResult = await client.query<Row>(
      "SELECT id, full_name, daily_transfer_limit_minor, notify_transactions FROM users WHERE id=$1",
      [params.userId]
    );
    const user = userResult.rows[0];
    if (!user) throw new Error("Sessão de utilizador inválida.");

    const accounts = await pgGetUserAccounts(params.userId);
    const fromAccount = accounts.find((a) => a.id === params.fromAccountId);
    if (!fromAccount) throw new Error("Conta de origem não encontrada.");
    if (fromAccount.status !== "active") throw new Error("A conta de origem está bloqueada.");

    let counterpartyName = "";
    let beneficiaryCountry: string | undefined;
    let toAccountId: string | null = null;

    if (params.kind === "own_account") {
      if (!params.toAccountId || params.toAccountId === params.fromAccountId) {
        throw new Error("Seleciona uma conta de destino diferente da conta de origem.");
      }
      const toAccount = accounts.find((a) => a.id === params.toAccountId);
      if (!toAccount) throw new Error("Conta de destino não encontrada.");
      if (toAccount.currency !== fromAccount.currency) {
        throw new Error("As contas têm moedas diferentes. Utiliza o Câmbio Multimoeda para converter entre moedas próprias.");
      }
      toAccountId = toAccount.id;
      counterpartyName = `Conta própria WALK (${toAccount.currency})`;
    } else {
      if (!params.beneficiaryId) throw new Error("Seleciona um beneficiário para a transferência.");
      const beneficiary = await client.query<Row>(
        "SELECT * FROM beneficiaries WHERE id=$1 AND user_id=$2",
        [params.beneficiaryId, params.userId]
      );
      if (!beneficiary.rows[0]) throw new Error("Beneficiário não encontrado na tua conta.");
      counterpartyName = String(beneficiary.rows[0].name);
      beneficiaryCountry = beneficiary.rows[0].country ? String(beneficiary.rows[0].country) : undefined;
    }

    const fee = pgPreviewTransferFeeMinor({
      kind: params.kind,
      currency: fromAccount.currency,
      amountMinor: params.amountMinor,
      beneficiaryCountry,
    });
    const totalDebit = params.amountMinor + fee.feeMinor;
    if (fromAccount.availableMinor < totalDebit) {
      throw new Error("Saldo disponível insuficiente para cobrir o montante e a comissão.");
    }

    if (params.kind === "beneficiary") {
      const startOfDay = new Date();
      startOfDay.setUTCHours(0, 0, 0, 0);
      const today = await client.query<{ currency: string; total_minor: string }>(
        `SELECT currency, SUM(amount_minor)::text AS total_minor
         FROM transactions
         WHERE user_id=$1
           AND direction='debit'
           AND type IN ('transfer_out','service_payment')
           AND status IN ('completed','pending')
           AND created_at >= $2
         GROUP BY currency`,
        [params.userId, startOfDay.toISOString()]
      );
      let usedTodayEurMinor = 0;
      for (const row of today.rows) {
        const currency = String(row.currency) as CurrencyCode;
        if (currency === "EUR") {
          usedTodayEurMinor += Number(row.total_minor);
        } else {
          const rate = await client.query<{ market_rate_scaled: string }>(
            "SELECT market_rate_scaled FROM exchange_rates WHERE base_currency=$1 AND quote_currency='EUR'",
            [currency]
          );
          if (rate.rows[0]) {
            usedTodayEurMinor += Math.round(
              Number(row.total_minor) * 1_000_000 / Number(rate.rows[0].market_rate_scaled)
            );
          }
        }
      }
      let thisTransferEurMinor = params.amountMinor;
      if (fromAccount.currency !== "EUR") {
        const rate = await client.query<{ market_rate_scaled: string }>(
          "SELECT market_rate_scaled FROM exchange_rates WHERE base_currency=$1 AND quote_currency='EUR'",
          [fromAccount.currency]
        );
        if (rate.rows[0]) {
          thisTransferEurMinor = Math.round(
            params.amountMinor * 1_000_000 / Number(rate.rows[0].market_rate_scaled)
          );
        }
      }
      if (
        usedTodayEurMinor + thisTransferEurMinor >
        Number(user.daily_transfer_limit_minor ?? 500000)
      ) {
        throw new Error("Esta operação ultrapassa o teu limite diário de transferências configurado em Segurança.");
      }
    }

    const scenario = params.demoScenario ?? "success";
    let status: TransactionStatus = "completed";
    let uncertainTimeout = false;
    let message = "Transferência confirmada e registada no ledger (Modo Demo).";
    if (scenario === "pending") {
      status = "pending";
      message = "Transferência submetida ao prestador simulado — aguarda liquidação.";
    } else if (scenario === "timeout_reconcile") {
      status = "pending";
      uncertainTimeout = true;
      message = "Timeout de comunicação simulado. Reconcilia antes de reenviar.";
    } else if (scenario === "fail") {
      status = "failed";
      message = "Operação recusada pelo prestador simulado. Nenhum valor foi debitado.";
    }

    const txId = generateId("tx");
    const now = new Date().toISOString();
    const reference = generateReference("WLK-TRF");
    const title = params.kind === "own_account"
      ? `Transferência interna (${fromAccount.currency})`
      : `Transferência para ${counterpartyName}`;
    const metadata = JSON.stringify({
      kind: params.kind,
      beneficiaryId: params.beneficiaryId ?? null,
      toAccountId,
      demoScenario: scenario,
      uncertainTimeout,
      synthetic: true,
    });

    await client.query(
      `INSERT INTO transactions (
         id, reference, user_id, account_id, currency, direction, type, status,
         amount_minor, fee_minor, category, title, counterparty_name, description,
         card_id, fx_quote_id, fx_rate_applied, is_simulated, metadata_json,
         created_at, updated_at
       ) VALUES (
         $1,$2,$3,$4,$5,'debit',$6,$7,$8,$9,'Transferências',$10,$11,$12,
         NULL,NULL,NULL,true,$13,$14,$14
       )`,
      [
        txId,
        reference,
        params.userId,
        fromAccount.id,
        fromAccount.currency,
        params.kind === "own_account" ? "internal_transfer" : "transfer_out",
        status,
        params.amountMinor,
        fee.feeMinor,
        title,
        counterpartyName,
        params.description || null,
        metadata,
        now,
      ]
    );

    if (status === "completed") {
      if (params.kind === "own_account" && toAccountId) {
        await client.query(
          `INSERT INTO ledger_entries (
             id, transaction_id, account_id, user_id, system_account_code,
             entry_type, amount_minor, currency, balance_after_minor, created_at
           ) VALUES
             ($1,$2,$3,$4,NULL,'debit',$5,$6,0,$7),
             ($8,$2,$9,$4,NULL,'credit',$5,$6,0,$7)`,
          [
            generateId("ldg"),
            txId,
            fromAccount.id,
            params.userId,
            params.amountMinor,
            fromAccount.currency,
            now,
            generateId("ldg"),
            toAccountId,
          ]
        );
      } else {
        await client.query(
          `INSERT INTO ledger_entries (
             id, transaction_id, account_id, user_id, system_account_code,
             entry_type, amount_minor, currency, balance_after_minor, created_at
           ) VALUES
             ($1,$2,$3,$4,NULL,'debit',$5,$6,0,$7),
             ($8,$2,NULL,$4,'SYS_EXTERNAL_SETTLEMENT','credit',$9,$6,0,$7)
             ${fee.feeMinor > 0 ? ",($10,$2,NULL,$4,'SYS_FEE_REVENUE','credit',$11,$6,0,$7)" : ""}`,
          fee.feeMinor > 0
            ? [
                generateId("ldg"), txId, fromAccount.id, params.userId,
                totalDebit, fromAccount.currency, now,
                generateId("ldg"), params.amountMinor,
                generateId("ldg"), fee.feeMinor,
              ]
            : [
                generateId("ldg"), txId, fromAccount.id, params.userId,
                totalDebit, fromAccount.currency, now,
                generateId("ldg"), params.amountMinor,
              ]
        );
      }
    }

    await client.query(
      `INSERT INTO transfers (
         id, transaction_id, user_id, from_account_id, to_account_id, beneficiary_id,
         kind, currency, amount_minor, fee_minor, status, demo_scenario,
         uncertain_timeout, idempotency_key, metadata_json, created_at, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$16)`,
      [
        generateId("trf"),
        txId,
        params.userId,
        fromAccount.id,
        toAccountId,
        params.kind === "beneficiary" ? params.beneficiaryId ?? null : null,
        params.kind,
        fromAccount.currency,
        params.amountMinor,
        fee.feeMinor,
        status,
        scenario,
        uncertainTimeout,
        idempotencyKey,
        metadata,
        now,
      ]
    );

    if (user.notify_transactions === undefined || Boolean(user.notify_transactions)) {
      await client.query(
        `INSERT INTO notifications (
           id,user_id,category,title,body,read_at,action_href,created_at
         ) VALUES ($1,$2,'transaction',$3,$4,NULL,'/app/movimentos',$5)`,
        [
          generateId("ntf"),
          params.userId,
          status === "completed" ? `Transferência enviada para ${counterpartyName}` :
            status === "pending" ? `Transferência pendente (${reference})` :
              `Transferência falhada (${reference})`,
          message,
          now,
        ]
      );
    }

    if (idempotencyKey) {
      const replay: TransferResult = {
        transactionId: txId,
        reference,
        status,
        uncertainTimeout,
        message,
        amountMinor: params.amountMinor,
        feeMinor: fee.feeMinor,
        currency: fromAccount.currency,
        counterpartyName,
        isSimulated: true,
        replayedFromIdempotency: false,
        createdAt: now,
      };
      await client.query(
        `INSERT INTO idempotency_keys (
           id,user_id,scope,idempotency_key,status_code,response_json,created_at
         ) VALUES ($1,$2,'transfer_create',$3,$4,$5,$6)
         ON CONFLICT (user_id,scope,idempotency_key) DO NOTHING`,
        [
          generateId("idem"),
          params.userId,
          idempotencyKey,
          uncertainTimeout ? 202 : 200,
          JSON.stringify(replay),
          now,
        ]
      );
    }

    return {
      transactionId: txId,
      reference,
      status,
      uncertainTimeout,
      message,
      amountMinor: params.amountMinor,
      feeMinor: fee.feeMinor,
      currency: fromAccount.currency,
      counterpartyName,
      isSimulated: true,
      replayedFromIdempotency: false,
      createdAt: now,
    };
  });

  await pgLogAuditEvent({
    userId: params.userId,
    action: "transfer.create",
    entityType: "transaction",
    entityId: result.transactionId,
    status: result.status === "completed" ? "success" : result.status === "pending" ? "pending" : "failure",
    details: `Transferência PostgreSQL • ${result.reference} • estado=${result.status}.`,
  });

  return result;
}

export class PgTransferResolutionError extends Error {
  constructor(
    public readonly code: "NOT_FOUND" | "INVALID_STATE" | "UNSUPPORTED_TYPE",
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
  }
}

export async function pgResolvePendingTransfer(params: {
  userId: string;
  transactionId: string;
  action: "settle" | "cancel" | "fail";
}): Promise<{ transactionId: string; status: TransactionStatus; message: string }> {
  return withPostgresTransaction(async (client) => {
    const txResult = await client.query<Row>(
      "SELECT * FROM transactions WHERE id=$1 AND user_id=$2",
      [params.transactionId, params.userId]
    );
    const row = txResult.rows[0];
    if (!row) throw new PgTransferResolutionError("NOT_FOUND", "Operação não encontrada.", 404);
    if (!["transfer_out", "internal_transfer"].includes(String(row.type))) {
      throw new PgTransferResolutionError("UNSUPPORTED_TYPE", "Este tipo de movimento não suporta reconciliação manual.", 400);
    }
    if (String(row.status) !== "pending") {
      throw new PgTransferResolutionError("INVALID_STATE", "Apenas operações pendentes podem ser reconciliadas ou canceladas.", 409);
    }

    const now = new Date().toISOString();
    if (params.action === "settle") {
      const update = await client.query(
        "UPDATE transactions SET status='completed', updated_at=$1 WHERE id=$2 AND user_id=$3 AND status='pending'",
        [now, params.transactionId, params.userId]
      );
      if (!update.rowCount) throw new PgTransferResolutionError("INVALID_STATE", "A operação já foi atualizada anteriormente.", 409);

      const amount = Number(row.amount_minor);
      const fee = Number(row.fee_minor ?? 0);
      const currency = String(row.currency) as CurrencyCode;
      const accountId = String(row.account_id);
      await client.query(
        `INSERT INTO ledger_entries (
           id, transaction_id, account_id, user_id, system_account_code,
           entry_type, amount_minor, currency, balance_after_minor, created_at
         ) VALUES
           ($1,$2,$3,$4,NULL,'debit',$5,$6,0,$7),
           ($8,$2,NULL,$4,'SYS_EXTERNAL_SETTLEMENT','credit',$9,$6,0,$7)
           ${fee > 0 ? ",($10,$2,NULL,$4,'SYS_FEE_REVENUE','credit',$11,$6,0,$7)" : ""}`,
        fee > 0
          ? [generateId("ldg"), params.transactionId, accountId, params.userId, amount + fee, currency, now, generateId("ldg"), amount, generateId("ldg"), fee]
          : [generateId("ldg"), params.transactionId, accountId, params.userId, amount + fee, currency, now, generateId("ldg"), amount]
      );
      await client.query(
        "UPDATE transfers SET status='completed', updated_at=$1 WHERE transaction_id=$2",
        [now, params.transactionId]
      );

      await pgLogAuditEvent({
        userId: params.userId,
        action: "transfer.reconciled_settled",
        entityType: "transaction",
        entityId: params.transactionId,
        status: "success",
        details: "Operação pendente reconciliada como liquidada no PostgreSQL ledger.",
      });

      return {
        transactionId: params.transactionId,
        status: "completed",
        message: "Reconciliação concluída: transferência confirmada e lançada no ledger.",
      };
    }

    const targetStatus: TransactionStatus = params.action === "cancel" ? "cancelled" : "failed";
    const update = await client.query(
      "UPDATE transactions SET status=$1, updated_at=$2 WHERE id=$3 AND user_id=$4 AND status='pending'",
      [targetStatus, now, params.transactionId, params.userId]
    );
    if (!update.rowCount) throw new PgTransferResolutionError("INVALID_STATE", "A operação já foi atualizada anteriormente.", 409);
    await client.query(
      "UPDATE transfers SET status=$1, updated_at=$2 WHERE transaction_id=$3",
      [targetStatus, now, params.transactionId]
    );
    await pgLogAuditEvent({
      userId: params.userId,
      action: `transfer.${targetStatus}`,
      entityType: "transaction",
      entityId: params.transactionId,
      status: "success",
      details: `Operação pendente marcada como ${targetStatus}; reserva libertada.`,
    });
    return {
      transactionId: params.transactionId,
      status: targetStatus,
      message: targetStatus === "cancelled"
        ? "Transferência pendente cancelada. O montante voltou a ficar disponível."
        : "Reconciliação concluída: operação falhada no prestador. Sem débito no saldo.",
    };
  });
}

export async function pgLookupTransferByIdempotencyKey(
  userId: string,
  idempotencyKey: string
): Promise<TransferResult | null> {
  const key = idempotencyKey.trim();
  if (!key) return null;
  const cached = await queryPostgres<Row>(
    `SELECT response_json FROM idempotency_keys
     WHERE user_id=$1 AND scope='transfer_create' AND idempotency_key=$2`,
    [userId, key]
  );
  if (!cached.rows[0]?.response_json) return null;
  const parsed = JSON.parse(String(cached.rows[0].response_json)) as TransferResult;
  const live = await queryPostgres<{ status: string }>(
    "SELECT status FROM transactions WHERE id=$1 AND user_id=$2",
    [parsed.transactionId, userId]
  );
  if (live.rows[0]) parsed.status = live.rows[0].status as TransactionStatus;
  return { ...parsed, replayedFromIdempotency: true };
}
