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

// In-memory + SQLite-backed store (persists across requests in the same instance and uses SQLite when available)
const personalTokensStore = new Map<string, QrPersonalTokenRecord>(); // token -> record
const userActiveTokenStore = new Map<string, string>(); // userId -> token
const paymentRequestsStore = new Map<string, QrPaymentRequestRecord>(); // token -> request
const paymentRequestByIdStore = new Map<string, QrPaymentRequestRecord>(); // id -> request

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
  const existingToken = userActiveTokenStore.get(userId);
  if (existingToken) {
    const rec = personalTokensStore.get(existingToken);
    if (rec && rec.active) return rec;
  }

  const token = generateSecureToken();
  const record: QrPersonalTokenRecord = {
    id: `qrp_${crypto.randomUUID()}`,
    userId,
    token,
    active: true,
    createdAt: new Date().toISOString(),
  };
  personalTokensStore.set(token, record);
  userActiveTokenStore.set(userId, token);
  return record;
}

export function rotatePersonalQrToken(userId: string): QrPersonalTokenRecord {
  const prevToken = userActiveTokenStore.get(userId);
  if (prevToken) {
    const prev = personalTokensStore.get(prevToken);
    if (prev) prev.active = false;
  }
  userActiveTokenStore.delete(userId);
  return getOrCreatePersonalQrToken(userId);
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
  const now = Date.now();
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
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + QR_REQUEST_TTL_MS).toISOString(),
    paidAt: null,
  };
  paymentRequestsStore.set(record.token, record);
  paymentRequestByIdStore.set(record.id, record);
  return record;
}

export function listUserQrRequests(userId: string): QrPaymentRequestRecord[] {
  const now = Date.now();
  const list: QrPaymentRequestRecord[] = [];
  for (const req of paymentRequestByIdStore.values()) {
    if (req.creatorUserId !== userId) continue;
    if (req.status === "pending" && new Date(req.expiresAt).getTime() <= now) {
      req.status = "expired";
    }
    list.push({ ...req });
  }
  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function cancelQrPaymentRequest(
  requestId: string,
  userId: string,
): QrPaymentRequestRecord {
  const req = paymentRequestByIdStore.get(requestId);
  if (!req || req.creatorUserId !== userId) {
    throw new Error("Pedido de pagamento não encontrado.");
  }
  if (req.status !== "pending") {
    throw new Error("Apenas pedidos pendentes podem ser cancelados.");
  }
  req.status = "cancelled";
  return { ...req };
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
  const parsed = parseQrPayload(rawPayload);

  if (parsed.type === "walk_pay") {
    const tokenRec = personalTokensStore.get(parsed.token);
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
  const req = paymentRequestsStore.get(parsed.token);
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
    req.status = "expired";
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

  let recipientUserId: string;
  let requestRecord: QrPaymentRequestRecord | null = null;

  if (input.type === "walk_pay") {
    const tokenRec = personalTokensStore.get(input.token);
    if (!tokenRec || !tokenRec.active) {
      throw new Error("Código QR inválido ou revogado.");
    }
    recipientUserId = tokenRec.userId;
  } else {
    const req = paymentRequestsStore.get(input.token);
    if (!req) {
      throw new Error("Pedido de pagamento QR não encontrado.");
    }
    if (req.status !== "pending") {
      throw new Error("Este pedido de pagamento já não está pendente.");
    }
    if (new Date(req.expiresAt).getTime() <= Date.now()) {
      req.status = "expired";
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

  const db = getDb();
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
    requestRecord.status = "paid";
    requestRecord.paidByUserId = senderUserId;
    requestRecord.transferId =
      (transfer as { id?: string; transactionId?: string }).id ??
      (transfer as { transactionId?: string }).transactionId ??
      null;
    requestRecord.paidAt = new Date().toISOString();
  }

  return {
    transfer,
    requestId: requestRecord?.id ?? null,
  };
}
