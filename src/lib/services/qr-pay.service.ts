import crypto from "node:crypto";
import { getDb } from "@/lib/db";
import { createTransfer, type TransferResult } from "@/lib/services/transfer.service";

export const LIVE_PAYMENTS_BLOCKED = true as const;
export type CurrencyCode = "EUR" | "USD" | "GBP" | "MZN";

export const QR_PAYLOAD_VERSION = 1 as const;
export const QR_MAX_PAYLOAD_LENGTH = 512;
export const QR_REQUEST_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export type QrTokenType = "walk_pay" | "walk_request";
export type QrRequestStatus = "pending" | "paid" | "expired" | "cancelled";

export interface QrPayload {
  version: 1;
  type: QrTokenType;
  token: string;
}

export interface QrPersonalTokenRecord {
  id: string;
  userId: string;
  token: string;
  active: boolean;
  createdAt: string;
}

export interface QrPaymentRequestRecord {
  id: string;
  creatorUserId: string;
  token: string;
  amountCents: number | null;
  currency: CurrencyCode;
  description: string | null;
  status: QrRequestStatus;
  paidByUserId: string | null;
  transferId: string | null;
  createdAt: string;
  expiresAt: string;
  paidAt: string | null;
}

export interface ResolvedQrRecipient {
  token: string;
  type: QrTokenType;
  recipientDisplayName: string;
  recipientInitials: string;
  recipientAvatarUrl: string | null;
  amountCents: number | null;
  currency: CurrencyCode;
  description: string | null;
  requestId: string | null;
}

function ensureQrPayTables() {
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS qr_personal_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token TEXT NOT NULL UNIQUE,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_qr_personal_tokens_user_active
      ON qr_personal_tokens(user_id, active);

    CREATE TABLE IF NOT EXISTS qr_payment_requests (
      id TEXT PRIMARY KEY,
      creator_user_id TEXT NOT NULL,
      token TEXT NOT NULL UNIQUE,
      amount_cents INTEGER,
      currency TEXT NOT NULL,
      description TEXT,
      status TEXT NOT NULL,
      paid_by_user_id TEXT,
      transfer_id TEXT,
      idempotency_key TEXT UNIQUE,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      paid_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_qr_payment_requests_creator
      ON qr_payment_requests(creator_user_id, created_at);
  `);
}

function mapTokenRow(row: Record<string, unknown>): QrPersonalTokenRecord {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    token: String(row.token),
    active: Number(row.active) === 1,
    createdAt: String(row.created_at),
  };
}

function mapRequestRow(row: Record<string, unknown>): QrPaymentRequestRecord {
  return {
    id: String(row.id),
    creatorUserId: String(row.creator_user_id),
    token: String(row.token),
    amountCents: row.amount_cents === null || row.amount_cents === undefined ? null : Number(row.amount_cents),
    currency: String(row.currency) as CurrencyCode,
    description: row.description === null || row.description === undefined ? null : String(row.description),
    status: String(row.status) as QrRequestStatus,
    paidByUserId: row.paid_by_user_id === null || row.paid_by_user_id === undefined ? null : String(row.paid_by_user_id),
    transferId: row.transfer_id === null || row.transfer_id === undefined ? null : String(row.transfer_id),
    createdAt: String(row.created_at),
    expiresAt: String(row.expires_at),
    paidAt: row.paid_at === null || row.paid_at === undefined ? null : String(row.paid_at),
  };
}

function generateSecureToken(): string {
  return crypto.randomBytes(24).toString("hex");
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "WK";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function buildQrPayloadString(type: QrTokenType, token: string): string {
  const payload: QrPayload = {
    version: QR_PAYLOAD_VERSION,
    type,
    token,
  };
  return JSON.stringify(payload);
}

export function parseQrPayload(raw: string): QrPayload {
  if (typeof raw !== "string") {
    throw new Error("Código QR inválido.");
  }
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > QR_MAX_PAYLOAD_LENGTH) {
    throw new Error("Código QR inválido ou demasiado longo.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new Error("Formato de código QR não reconhecido pela WALK.");
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("Estrutura de código QR inválida.");
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.version !== QR_PAYLOAD_VERSION) {
    throw new Error("Versão de código QR não suportada.");
  }
  if (obj.type !== "walk_pay" && obj.type !== "walk_request") {
    throw new Error("Tipo de código QR inválido.");
  }
  if (typeof obj.token !== "string" || !/^[a-f0-9]{32,64}$/i.test(obj.token)) {
    throw new Error("Token de código QR inválido.");
  }

  return {
    version: 1,
    type: obj.type,
    token: obj.token,
  };
}

export function getOrCreatePersonalQrToken(userId: string): QrPersonalTokenRecord {
  ensureQrPayTables();
  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM qr_personal_tokens WHERE user_id = ? AND active = 1 ORDER BY created_at DESC LIMIT 1")
    .get(userId);
  if (existing) {
    return mapTokenRow(existing);
  }

  const token = generateSecureToken();
  const now = new Date().toISOString();
  const id = `qrp_${crypto.randomUUID()}`;
  db.prepare(
    "INSERT INTO qr_personal_tokens (id, user_id, token, active, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)",
  ).run(id, userId, token, now, now);

  return { id, userId, token, active: true, createdAt: now };
}

export function rotatePersonalQrToken(userId: string): QrPersonalTokenRecord {
  ensureQrPayTables();
  const db = getDb();
  const now = new Date().toISOString();
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare("UPDATE qr_personal_tokens SET active = 0, updated_at = ? WHERE user_id = ? AND active = 1").run(
      now,
      userId,
    );
    const token = generateSecureToken();
    const id = `qrp_${crypto.randomUUID()}`;
    db.prepare(
      "INSERT INTO qr_personal_tokens (id, user_id, token, active, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)",
    ).run(id, userId, token, now, now);
    db.exec("COMMIT");
    return { id, userId, token, active: true, createdAt: now };
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

export function createQrPaymentRequest(
  creatorUserId: string,
  input: {
    amountCents?: number | null;
    currency: CurrencyCode;
    description?: string | null;
  },
): QrPaymentRequestRecord {
  if (input.amountCents !== undefined && input.amountCents !== null) {
    if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) {
      throw new Error("O montante do pedido deve ser positivo.");
    }
  }
  ensureQrPayTables();
  const db = getDb();
  const nowMs = Date.now();
  const createdAt = new Date(nowMs).toISOString();
  const expiresAt = new Date(nowMs + QR_REQUEST_TTL_MS).toISOString();
  const record: QrPaymentRequestRecord = {
    id: `qrr_${crypto.randomUUID()}`,
    creatorUserId,
    token: generateSecureToken(),
    amountCents: input.amountCents ?? null,
    currency: input.currency,
    description: input.description?.trim().slice(0, 120) || null,
    status: "pending",
    paidByUserId: null,
    transferId: null,
    createdAt,
    expiresAt,
    paidAt: null,
  };
  db.prepare(
    "INSERT INTO qr_payment_requests (id, creator_user_id, token, amount_cents, currency, description, status, paid_by_user_id, transfer_id, created_at, expires_at, paid_at) VALUES (?, ?, ?, ?, ?, ?, 'pending', NULL, NULL, ?, ?, NULL)",
  ).run(
    record.id,
    record.creatorUserId,
    record.token,
    record.amountCents,
    record.currency,
    record.description,
    record.createdAt,
    record.expiresAt,
  );
  return record;
}

export function listUserQrRequests(userId: string): QrPaymentRequestRecord[] {
  ensureQrPayTables();
  const db = getDb();
  const nowIso = new Date().toISOString();
  db.prepare(
    "UPDATE qr_payment_requests SET status = 'expired' WHERE creator_user_id = ? AND status = 'pending' AND expires_at <= ?",
  ).run(userId, nowIso);
  const rows = db
    .prepare("SELECT * FROM qr_payment_requests WHERE creator_user_id = ? ORDER BY created_at DESC")
    .all(userId);
  return rows.map(mapRequestRow);
}

export function cancelQrPaymentRequest(
  requestId: string,
  userId: string,
): QrPaymentRequestRecord {
  ensureQrPayTables();
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM qr_payment_requests WHERE id = ? AND creator_user_id = ?")
    .get(requestId, userId);
  if (!row) {
    throw new Error("Pedido de pagamento não encontrado.");
  }
  const req = mapRequestRow(row);
  if (req.status !== "pending") {
    throw new Error("Apenas pedidos pendentes podem ser cancelados.");
  }
  db.prepare("UPDATE qr_payment_requests SET status = 'cancelled' WHERE id = ? AND creator_user_id = ?").run(
    requestId,
    userId,
  );
  return { ...req, status: "cancelled" };
}

function lookupPublicUser(userId: string): {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
} {
  const db = getDb();
  const row = db
    .prepare("SELECT id, name, email, avatar_url FROM users WHERE id = ? LIMIT 1")
    .get(userId) as
    | { id: string; name: string; email: string; avatar_url: string | null }
    | undefined;
  if (!row) {
    throw new Error("Destinatário não encontrado.");
  }
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    avatarUrl: row.avatar_url ?? null,
  };
}

export function resolveQrPayload(
  rawPayload: string,
  viewerUserId: string,
): ResolvedQrRecipient {
  ensureQrPayTables();
  const db = getDb();
  const parsed = parseQrPayload(rawPayload);

  if (parsed.type === "walk_pay") {
    const row = db
      .prepare("SELECT * FROM qr_personal_tokens WHERE token = ?")
      .get(parsed.token);
    const tokenRec = row ? mapTokenRow(row) : null;
    if (!tokenRec || !tokenRec.active) {
      throw new Error("Código QR inválido ou revogado.");
    }
    if (tokenRec.userId === viewerUserId) {
      throw new Error("Não podes enviar dinheiro para a tua própria conta.");
    }
    const recipient = lookupPublicUser(tokenRec.userId);
    return {
      token: parsed.token,
      type: "walk_pay",
      recipientDisplayName: recipient.name,
      recipientInitials: getInitials(recipient.name),
      recipientAvatarUrl: recipient.avatarUrl,
      amountCents: null,
      currency: "EUR",
      description: null,
      requestId: null,
    };
  }

  // walk_request
  const reqRow = db
    .prepare("SELECT * FROM qr_payment_requests WHERE token = ?")
    .get(parsed.token);
  const req = reqRow ? mapRequestRow(reqRow) : null;
  if (!req) {
    throw new Error("Pedido de pagamento QR não encontrado.");
  }
  if (req.status === "cancelled") {
    throw new Error("Este pedido de pagamento foi cancelado.");
  }
  if (req.status === "paid") {
    throw new Error("Este pedido de pagamento já foi pago.");
  }
  if (new Date(req.expiresAt).getTime() <= Date.now()) {
    db.prepare("UPDATE qr_payment_requests SET status = 'expired' WHERE id = ?").run(req.id);
    throw new Error("Este pedido de pagamento expirou.");
  }
  if (req.creatorUserId === viewerUserId) {
    throw new Error("Não podes pagar um pedido criado por ti.");
  }

  const recipient = lookupPublicUser(req.creatorUserId);
  return {
    token: parsed.token,
    type: "walk_request",
    recipientDisplayName: recipient.name,
    recipientInitials: getInitials(recipient.name),
    recipientAvatarUrl: recipient.avatarUrl,
    amountCents: req.amountCents,
    currency: req.currency,
    description: req.description,
    requestId: req.id,
  };
}

export async function executeQrDemoTransfer(
  senderUserId: string,
  input: {
    token: string;
    type: QrTokenType;
    amountCents: number;
    currency: CurrencyCode;
    description?: string;
    idempotencyKey?: string;
  },
): Promise<{ transfer: TransferResult; requestId: string | null }> {
  if (!LIVE_PAYMENTS_BLOCKED) {
    throw new Error("Configuração de segurança inválida.");
  }
  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) {
    throw new Error("Montante inválido.");
  }

  ensureQrPayTables();
  const db = getDb();

  let recipientUserId: string;
  let requestRecord: QrPaymentRequestRecord | null = null;

  if (input.type === "walk_pay") {
    const row = db
      .prepare("SELECT * FROM qr_personal_tokens WHERE token = ?")
      .get(input.token);
    const tokenRec = row ? mapTokenRow(row) : null;
    if (!tokenRec || !tokenRec.active) {
      throw new Error("Código QR inválido ou revogado.");
    }
    recipientUserId = tokenRec.userId;
  } else {
    const reqRow = db
      .prepare("SELECT * FROM qr_payment_requests WHERE token = ?")
      .get(input.token);
    const req = reqRow ? mapRequestRow(reqRow) : null;
    if (!req) {
      throw new Error("Pedido de pagamento QR não encontrado.");
    }
    if (req.status !== "pending") {
      throw new Error("Este pedido de pagamento já não está pendente.");
    }
    if (new Date(req.expiresAt).getTime() <= Date.now()) {
      db.prepare("UPDATE qr_payment_requests SET status = 'expired' WHERE id = ?").run(req.id);
      throw new Error("Este pedido de pagamento expirou.");
    }
    if (req.amountCents !== null && req.amountCents !== input.amountCents) {
      throw new Error("O montante não corresponde ao pedido de pagamento.");
    }
    if (req.currency !== input.currency) {
      throw new Error("A moeda não corresponde ao pedido de pagamento.");
    }
    recipientUserId = req.creatorUserId;
    requestRecord = req;
  }

  if (recipientUserId === senderUserId) {
    throw new Error("Não podes transferir para a tua própria conta.");
  }

  const fromAcc = db
    .prepare("SELECT id FROM accounts WHERE user_id = ? AND currency = ? LIMIT 1")
    .get(senderUserId, input.currency) as { id: string } | undefined;
  if (!fromAcc) {
    throw new Error(`Não tens conta em ${input.currency} para enviar.`);
  }
  const toAcc = db
    .prepare("SELECT id FROM accounts WHERE user_id = ? AND currency = ? LIMIT 1")
    .get(recipientUserId, input.currency) as { id: string } | undefined;
  if (!toAcc) {
    throw new Error(`O destinatário não tem conta em ${input.currency}.`);
  }

  const transfer = await createTransfer({
    userId: senderUserId,
    kind: "own_account",
    fromAccountId: fromAcc.id,
    toAccountId: toAcc.id,
    amountMinor: input.amountCents,
    description:
      input.description?.trim() ||
      (requestRecord
        ? `QR Pay · ${requestRecord.description || "Pedido"}`
        : "WALK QR Pay (DEMO)"),
    idempotencyKey: input.idempotencyKey,
  });

  if (requestRecord) {
    const transferId =
      (transfer as { id?: string; transactionId?: string }).id ??
      (transfer as { transactionId?: string }).transactionId ??
      null;
    const paidAt = new Date().toISOString();
    db.prepare(
      "UPDATE qr_payment_requests SET status = 'paid', paid_by_user_id = ?, transfer_id = ?, paid_at = ? WHERE id = ? AND status = 'pending'",
    ).run(senderUserId, transferId, paidAt, requestRecord.id);
  }

  return {
    transfer,
    requestId: requestRecord?.id ?? null,
  };
}
