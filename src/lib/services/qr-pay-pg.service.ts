import crypto from "node:crypto";
import { queryPostgres, withPostgresTransaction } from "@/lib/db/postgres";
import {
  buildQrPayloadString,
  parseQrPayload,
  type CurrencyCode,
  type QrPaymentRequestRecord,
  type QrPersonalTokenRecord,
  type ResolvedQrRecipient,
} from "@/lib/services/qr-pay.service";

const VALID_CURRENCIES: CurrencyCode[] = ["EUR", "USD", "GBP", "MZN"];
const REQUEST_EXPIRY_MINUTES = 30;
const MAX_AMOUNT_CENTS = 5_000_000;

let schemaReady = false;

async function ensureQrPaySchemaPg(): Promise<void> {
  if (schemaReady) return;
  await queryPostgres(`
    CREATE TABLE IF NOT EXISTS qr_personal_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token TEXT NOT NULL UNIQUE,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS qr_payment_requests (
      id TEXT PRIMARY KEY,
      requester_user_id TEXT NOT NULL,
      token TEXT NOT NULL UNIQUE,
      amount_cents BIGINT NOT NULL,
      currency TEXT NOT NULL,
      description TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      paid_by_user_id TEXT,
      transfer_id TEXT,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  schemaReady = true;
}

function generateSecureToken(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(16).toString("base64url")}`;
}

export async function getOrCreatePersonalQrTokenPg(
  userId: string,
): Promise<QrPersonalTokenRecord> {
  await ensureQrPaySchemaPg();
  const existing = await queryPostgres<{
    id: string;
    user_id: string;
    token: string;
    active: number;
    created_at: string;
  }>(
    `SELECT id, user_id, token, active, created_at
     FROM qr_personal_tokens
     WHERE user_id = $1 AND active = 1
     ORDER BY created_at DESC
     LIMIT 1`,
    [userId],
  );

  if (existing.rows[0]) {
    const r = existing.rows[0];
    return {
      id: r.id,
      userId: r.user_id,
      token: r.token,
      active: Boolean(r.active),
      createdAt: new Date(r.created_at).toISOString(),
    };
  }

  const id = `qrt_${crypto.randomUUID()}`;
  const token = generateSecureToken("wp");
  const now = new Date().toISOString();
  await queryPostgres(
    `INSERT INTO qr_personal_tokens (id, user_id, token, active, created_at)
     VALUES ($1, $2, $3, 1, $4)`,
    [id, userId, token, now],
  );

  return { id, userId, token, active: true, createdAt: now };
}

export async function rotatePersonalQrTokenPg(
  userId: string,
): Promise<QrPersonalTokenRecord> {
  await ensureQrPaySchemaPg();
  const id = `qrt_${crypto.randomUUID()}`;
  const token = generateSecureToken("wp");
  const now = new Date().toISOString();

  await withPostgresTransaction(async (client) => {
    await client.query(
      `UPDATE qr_personal_tokens SET active = 0 WHERE user_id = $1 AND active = 1`,
      [userId],
    );
    await client.query(
      `INSERT INTO qr_personal_tokens (id, user_id, token, active, created_at)
       VALUES ($1, $2, $3, 1, $4)`,
      [id, userId, token, now],
    );
  });

  return { id, userId, token, active: true, createdAt: now };
}

function mapRequestRow(row: {
  id: string;
  requester_user_id: string;
  token: string;
  amount_cents: string | number;
  currency: string;
  description: string | null;
  status: string;
  paid_by_user_id: string | null;
  transfer_id: string | null;
  expires_at: string;
  created_at: string;
}): QrPaymentRequestRecord {
  const expiresIso = new Date(row.expires_at).toISOString();
  const isExpired =
    row.status === "pending" && new Date(expiresIso).getTime() <= Date.now();
  return {
    id: row.id,
    creatorUserId: row.requester_user_id,
    token: row.token,
    amountCents: Number(row.amount_cents),
    currency: row.currency as CurrencyCode,
    description: row.description,
    status: (isExpired ? "expired" : row.status) as QrPaymentRequestRecord["status"],
    paidByUserId: row.paid_by_user_id,
    transferId: row.transfer_id,
    expiresAt: expiresIso,
    createdAt: new Date(row.created_at).toISOString(),
    paidAt: null,
  };
}

export async function createQrPaymentRequestPg(
  userId: string,
  input: { amountCents: number; currency: CurrencyCode; description?: string },
): Promise<QrPaymentRequestRecord> {
  await ensureQrPaySchemaPg();
  const amountCents = Math.round(Number(input.amountCents));
  if (!Number.isFinite(amountCents) || amountCents <= 0 || amountCents > MAX_AMOUNT_CENTS) {
    throw new Error("Montante inválido para pedido QR.");
  }
  if (!VALID_CURRENCIES.includes(input.currency)) {
    throw new Error("Moeda não suportada para pedido QR.");
  }

  const description = input.description?.trim().slice(0, 140) || null;
  const id = `qrr_${crypto.randomUUID()}`;
  const token = generateSecureToken("wr");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + REQUEST_EXPIRY_MINUTES * 60_000).toISOString();
  const createdAt = now.toISOString();

  await queryPostgres(
    `INSERT INTO qr_payment_requests
       (id, requester_user_id, token, amount_cents, currency, description, status, expires_at, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, 'pending', $7, $8, $8)`,
    [id, userId, token, amountCents, input.currency, description, expiresAt, createdAt],
  );

  return {
    id,
    creatorUserId: userId,
    token,
    amountCents,
    currency: input.currency,
    description,
    status: "pending",
    paidByUserId: null,
    transferId: null,
    expiresAt,
    createdAt,
    paidAt: null,
  };
}

export async function listUserQrRequestsPg(
  userId: string,
): Promise<QrPaymentRequestRecord[]> {
  await ensureQrPaySchemaPg();
  const res = await queryPostgres<{
    id: string;
    requester_user_id: string;
    token: string;
    amount_cents: string | number;
    currency: string;
    description: string | null;
    status: string;
    paid_by_user_id: string | null;
    transfer_id: string | null;
    expires_at: string;
    created_at: string;
  }>(
    `SELECT id, requester_user_id, token, amount_cents, currency, description,
            status, paid_by_user_id, transfer_id, expires_at, created_at
     FROM qr_payment_requests
     WHERE requester_user_id = $1
     ORDER BY created_at DESC
     LIMIT 30`,
    [userId],
  );

  return res.rows.map(mapRequestRow);
}

export async function cancelQrPaymentRequestPg(
  userId: string,
  requestId: string,
): Promise<QrPaymentRequestRecord> {
  await ensureQrPaySchemaPg();
  const res = await queryPostgres<{
    id: string;
    requester_user_id: string;
    token: string;
    amount_cents: string | number;
    currency: string;
    description: string | null;
    status: string;
    paid_by_user_id: string | null;
    transfer_id: string | null;
    expires_at: string;
    created_at: string;
  }>(
    `SELECT id, requester_user_id, token, amount_cents, currency, description,
            status, paid_by_user_id, transfer_id, expires_at, created_at
     FROM qr_payment_requests
     WHERE id = $1 AND requester_user_id = $2
     LIMIT 1`,
    [requestId, userId],
  );

  const row = res.rows[0];
  if (!row) {
    throw new Error("Pedido QR não encontrado.");
  }
  if (row.status !== "pending") {
    throw new Error("Apenas pedidos pendentes podem ser cancelados.");
  }

  await queryPostgres(
    `UPDATE qr_payment_requests SET status = 'cancelled', updated_at = NOW() WHERE id = $1`,
    [requestId],
  );

  return { ...mapRequestRow(row), status: "cancelled" };
}

export async function resolveQrPayloadPg(
  viewerUserId: string,
  raw: string,
): Promise<ResolvedQrRecipient> {
  await ensureQrPaySchemaPg();
  const parsed = parseQrPayload(raw);

  if (parsed.type === "walk_pay") {
    const res = await queryPostgres<{
      user_id: string;
      first_name: string | null;
      last_name: string | null;
      email: string;
    }>(
      `SELECT t.user_id, u.first_name, u.last_name, u.email
       FROM qr_personal_tokens t
       JOIN users u ON u.id = t.user_id
       WHERE t.token = $1 AND t.active = 1
       LIMIT 1`,
      [parsed.token],
    );

    const row = res.rows[0];
    if (!row) {
      throw new Error("Código QR WALK inválido ou revogado.");
    }
    if (row.user_id === viewerUserId) {
      throw new Error("Não é possível pagar para o seu próprio QR.");
    }

    const displayName =
      [row.first_name, row.last_name].filter(Boolean).join(" ").trim() || row.email;
    const initials = displayName
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("");

    return {
      type: "walk_pay",
      token: parsed.token,
      recipientDisplayName: displayName,
      recipientInitials: initials || "W",
      recipientAvatarUrl: null,
      amountCents: null,
      currency: "EUR",
      description: null,
      requestId: null,
    };
  }

  const reqRes = await queryPostgres<{
    id: string;
    requester_user_id: string;
    token: string;
    amount_cents: string | number;
    currency: string;
    description: string | null;
    status: string;
    expires_at: string;
    first_name: string | null;
    last_name: string | null;
    email: string;
  }>(
    `SELECT r.id, r.requester_user_id, r.token, r.amount_cents, r.currency, r.description,
            r.status, r.expires_at, u.first_name, u.last_name, u.email
     FROM qr_payment_requests r
     JOIN users u ON u.id = r.requester_user_id
     WHERE r.token = $1
     LIMIT 1`,
    [parsed.token],
  );

  const reqRow = reqRes.rows[0];
  if (!reqRow) {
    throw new Error("Pedido de pagamento QR não encontrado.");
  }
  if (reqRow.requester_user_id === viewerUserId) {
    throw new Error("Não é possível pagar o seu próprio pedido QR.");
  }
  if (reqRow.status !== "pending") {
    throw new Error("Este pedido QR já foi concluído ou cancelado.");
  }
  if (new Date(reqRow.expires_at).getTime() <= Date.now()) {
    await queryPostgres(
      `UPDATE qr_payment_requests SET status = 'expired', updated_at = NOW() WHERE id = $1`,
      [reqRow.id],
    );
    throw new Error("Este pedido QR expirou.");
  }

  const displayName =
    [reqRow.first_name, reqRow.last_name].filter(Boolean).join(" ").trim() ||
    reqRow.email;
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  return {
    type: "walk_request",
    token: parsed.token,
    requestId: reqRow.id,
    recipientDisplayName: displayName,
    recipientInitials: initials || "W",
    recipientAvatarUrl: null,
    amountCents: Number(reqRow.amount_cents),
    currency: reqRow.currency as CurrencyCode,
    description: reqRow.description,
  };
}

export async function executeQrDemoTransferPg(
  payerUserId: string,
  input: {
    token: string;
    type: "walk_pay" | "walk_request";
    amountCents: number;
    currency: CurrencyCode;
    description?: string;
    idempotencyKey?: string;
  },
) {
  const resolved = await resolveQrPayloadPg(
    payerUserId,
    buildQrPayloadString(input.type, input.token),
  );

  const amountCents =
    resolved.type === "walk_request"
      ? resolved.amountCents!
      : Math.round(Number(input.amountCents));
  const currency =
    resolved.type === "walk_request" ? resolved.currency! : input.currency;

  const description =
    input.description?.trim() ||
    resolved.description ||
    `QR Pay para ${resolved.recipientDisplayName}`;

  const transferId = `tx_qr_${crypto.randomUUID()}`;
  const reference = `QR-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

  await withPostgresTransaction(async (client) => {
    let recipientUserId: string | undefined;
    if (resolved.type === "walk_pay") {
      const tokRes = await client.query<{ user_id: string }>(
        `SELECT user_id FROM qr_personal_tokens WHERE token = $1 AND active = 1 LIMIT 1`,
        [resolved.token],
      );
      recipientUserId = tokRes.rows[0]?.user_id;
    } else if (resolved.requestId) {
      const reqRes = await client.query<{ requester_user_id: string }>(
        `SELECT requester_user_id FROM qr_payment_requests WHERE id = $1 LIMIT 1`,
        [resolved.requestId],
      );
      recipientUserId = reqRes.rows[0]?.requester_user_id;
    }
    if (!recipientUserId) {
      throw new Error("Destinatário QR não encontrado.");
    }

    const payerAcc = await client.query<{ id: string }>(
      `SELECT id FROM accounts WHERE user_id = $1 AND currency = $2 LIMIT 1`,
      [payerUserId, currency],
    );
    const fromAccountId = payerAcc.rows[0]?.id;
    if (!fromAccountId) {
      throw new Error(`Conta ${currency} não encontrada.`);
    }

    const balRes = await client.query<{ balance: string }>(
      `SELECT COALESCE(SUM(amount_minor), 0) AS balance FROM ledger_entries WHERE account_id = $1`,
      [fromAccountId],
    );
    const currentBalance = Number(balRes.rows[0]?.balance ?? 0);
    if (currentBalance < amountCents) {
      throw new Error("Saldo insuficiente para concluir o pagamento QR.");
    }

    const recAcc = await client.query<{ id: string }>(
      `SELECT id FROM accounts WHERE user_id = $1 AND currency = $2 LIMIT 1`,
      [recipientUserId, currency],
    );
    const toAccountId = recAcc.rows[0]?.id;
    if (!toAccountId) {
      throw new Error(`O destinatário não tem conta ${currency} ativa.`);
    }

    await client.query(
      `INSERT INTO transactions
         (id, user_id, account_id, type, status, amount_minor, currency, description, reference, created_at)
       VALUES ($1, $2, $3, 'qr_pay', 'completed', $4, $5, $6, $7, NOW())`,
      [transferId, payerUserId, fromAccountId, -amountCents, currency, description, reference],
    );

    await client.query(
      `INSERT INTO ledger_entries (id, transaction_id, account_id, amount_minor, currency, created_at)
       VALUES ($1, $2, $3, $4, $5, NOW()), ($6, $2, $7, $8, $5, NOW())`,
      [
        `le_${crypto.randomUUID()}`,
        transferId,
        fromAccountId,
        -amountCents,
        currency,
        `le_${crypto.randomUUID()}`,
        toAccountId,
        amountCents,
      ],
    );

    if (resolved.type === "walk_request" && resolved.requestId) {
      await client.query(
        `UPDATE qr_payment_requests
         SET status = 'paid', paid_by_user_id = $1, transfer_id = $2, updated_at = NOW()
         WHERE id = $3`,
        [payerUserId, transferId, resolved.requestId],
      );
    }
  });

  return {
    transfer: {
      id: transferId,
      reference,
      amountCents,
      currency,
      description,
      status: "completed",
    },
    requestId: resolved.requestId ?? null,
    demoMode: true,
  };
}
