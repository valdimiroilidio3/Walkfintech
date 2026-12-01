import crypto from "node:crypto";
import { getDb } from "@/lib/db";

export interface ConversationSummary {
  id: string;
  contactId: string;
  contactName: string;
  contactCurrency: string;
  lastMessagePreview: string | null;
  lastMessageAt: string | null;
  unreadCount: number;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  contactId: string;
  senderRole: "user" | "contact" | "system";
  body: string;
  relatedTransferId: string | null;
  status: "sent" | "delivered" | "read" | "failed";
  createdAt: string;
}

export const MAX_MESSAGE_LENGTH = 1000;

export function listConversations(
  userId: string,
  searchQuery?: string
): ConversationSummary[] {
  const db = getDb();
  const q = searchQuery?.trim().toLowerCase() ?? "";

  const rows = db
    .prepare(
      `SELECT c.id, c.contact_id, b.name AS contact_name, b.currency AS contact_currency,
              c.last_message_preview, c.last_message_at, c.unread_count, c.updated_at
       FROM conversations c
       INNER JOIN beneficiaries b ON b.id = c.contact_id AND b.user_id = c.user_id
       WHERE c.user_id = ?
       ORDER BY COALESCE(c.last_message_at, c.updated_at) DESC`
    )
    .all(userId) as Array<{
    id: string;
    contact_id: string;
    contact_name: string;
    contact_currency: string;
    last_message_preview: string | null;
    last_message_at: string | null;
    unread_count: number;
    updated_at: string;
  }>;

  const mapped: ConversationSummary[] = rows.map((r) => ({
    id: r.id,
    contactId: r.contact_id,
    contactName: r.contact_name,
    contactCurrency: r.contact_currency,
    lastMessagePreview: r.last_message_preview,
    lastMessageAt: r.last_message_at,
    unreadCount: r.unread_count,
    updatedAt: r.updated_at,
  }));

  if (!q) return mapped;
  return mapped.filter(
    (c) =>
      c.contactName.toLowerCase().includes(q) ||
      (c.lastMessagePreview?.toLowerCase().includes(q) ?? false)
  );
}

export function getConversationWithMessages(
  userId: string,
  contactId: string
): {
  conversation: ConversationSummary;
  messages: ChatMessage[];
} | null {
  const db = getDb();

  const contact = db
    .prepare(
      `SELECT id, name, currency FROM beneficiaries WHERE id = ? AND user_id = ?`
    )
    .get(contactId, userId) as
    | { id: string; name: string; currency: string }
    | undefined;

  if (!contact) {
    return null;
  }

  let conv = db
    .prepare(
      `SELECT id, last_message_preview, last_message_at, unread_count, updated_at
       FROM conversations
       WHERE user_id = ? AND contact_id = ?`
    )
    .get(userId, contactId) as
    | {
        id: string;
        last_message_preview: string | null;
        last_message_at: string | null;
        unread_count: number;
        updated_at: string;
      }
    | undefined;

  const now = new Date().toISOString();
  if (!conv) {
    const newId = `conv_${crypto.randomUUID()}`;
    db.prepare(
      `INSERT INTO conversations (id, user_id, contact_id, last_message_preview, last_message_at, unread_count, created_at, updated_at)
       VALUES (?, ?, ?, NULL, NULL, 0, ?, ?)`
    ).run(newId, userId, contactId, now, now);
    conv = {
      id: newId,
      last_message_preview: null,
      last_message_at: null,
      unread_count: 0,
      updated_at: now,
    };
  } else if (conv.unread_count > 0) {
    db.prepare(
      `UPDATE conversations SET unread_count = 0 WHERE id = ? AND user_id = ?`
    ).run(conv.id, userId);
    conv.unread_count = 0;
  }

  const msgRows = db
    .prepare(
      `SELECT id, conversation_id, contact_id, sender_role, body, related_transfer_id, status, created_at
       FROM messages
       WHERE conversation_id = ? AND user_id = ?
       ORDER BY created_at ASC`
    )
    .all(conv.id, userId) as Array<{
    id: string;
    conversation_id: string;
    contact_id: string;
    sender_role: "user" | "contact" | "system";
    body: string;
    related_transfer_id: string | null;
    status: "sent" | "delivered" | "read" | "failed";
    created_at: string;
  }>;

  return {
    conversation: {
      id: conv.id,
      contactId: contact.id,
      contactName: contact.name,
      contactCurrency: contact.currency,
      lastMessagePreview: conv.last_message_preview,
      lastMessageAt: conv.last_message_at,
      unreadCount: conv.unread_count,
      updatedAt: conv.updated_at,
    },
    messages: msgRows.map((m) => ({
      id: m.id,
      conversationId: m.conversation_id,
      contactId: m.contact_id,
      senderRole: m.sender_role,
      body: m.body,
      relatedTransferId: m.related_transfer_id,
      status: m.status,
      createdAt: m.created_at,
    })),
  };
}

export function sendMessage(params: {
  userId: string;
  contactId: string;
  body: string;
  clientMessageId?: string;
  relatedTransferId?: string;
}):
  | { ok: true; message: ChatMessage; deduplicated: boolean }
  | { ok: false; status: number; error: string } {
  const trimmed = params.body.trim();
  if (!trimmed) {
    return { ok: false, status: 400, error: "A mensagem não pode estar vazia." };
  }
  if (trimmed.length > MAX_MESSAGE_LENGTH) {
    return {
      ok: false,
      status: 400,
      error: `A mensagem não pode exceder ${MAX_MESSAGE_LENGTH} caracteres.`,
    };
  }

  const db = getDb();

  if (params.clientMessageId) {
    const existing = db
      .prepare(
        `SELECT id, conversation_id, contact_id, sender_role, body, related_transfer_id, status, created_at
         FROM messages
         WHERE user_id = ? AND client_message_id = ?`
      )
      .get(params.userId, params.clientMessageId) as
      | {
          id: string;
          conversation_id: string;
          contact_id: string;
          sender_role: "user" | "contact" | "system";
          body: string;
          related_transfer_id: string | null;
          status: "sent" | "delivered" | "read" | "failed";
          created_at: string;
        }
      | undefined;

    if (existing) {
      return {
        ok: true,
        deduplicated: true,
        message: {
          id: existing.id,
          conversationId: existing.conversation_id,
          contactId: existing.contact_id,
          senderRole: existing.sender_role,
          body: existing.body,
          relatedTransferId: existing.related_transfer_id,
          status: existing.status,
          createdAt: existing.created_at,
        },
      };
    }
  }

  const convData = getConversationWithMessages(params.userId, params.contactId);
  if (!convData) {
    return { ok: false, status: 404, error: "Contacto não encontrado." };
  }

  const now = new Date().toISOString();
  const msgId = `msg_${crypto.randomUUID()}`;
  const preview = trimmed.length > 90 ? `${trimmed.slice(0, 87)}...` : trimmed;

  db.prepare(
    `INSERT INTO messages (id, conversation_id, user_id, contact_id, sender_role, body, client_message_id, related_transfer_id, status, created_at)
     VALUES (?, ?, ?, ?, 'user', ?, ?, ?, 'sent', ?)`
  ).run(
    msgId,
    convData.conversation.id,
    params.userId,
    params.contactId,
    trimmed,
    params.clientMessageId ?? null,
    params.relatedTransferId ?? null,
    now
  );

  db.prepare(
    `UPDATE conversations
     SET last_message_preview = ?, last_message_at = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`
  ).run(preview, now, now, convData.conversation.id, params.userId);

  return {
    ok: true,
    deduplicated: false,
    message: {
      id: msgId,
      conversationId: convData.conversation.id,
      contactId: params.contactId,
      senderRole: "user",
      body: trimmed,
      relatedTransferId: params.relatedTransferId ?? null,
      status: "sent",
      createdAt: now,
    },
  };
}
