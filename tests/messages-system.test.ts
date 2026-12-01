import { describe, expect, it } from "vitest";
import { getDb } from "@/lib/db";
import { createBeneficiary } from "@/lib/services/user.service";
import {
  getConversationWithMessages,
  listConversations,
  MAX_MESSAGE_LENGTH,
  sendMessage,
} from "@/lib/services/messages.service";

describe("WALK Fintech — Sistema de Mensagens Individuais por Contacto", () => {
  const db = getDb();

  const testUserId = `usr_msg_test_${Date.now()}`;
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO users (id, email, password_hash, full_name, created_at, updated_at)
     VALUES (?, ?, 'hash', 'Teste Mensagens', ?, ?)`
  ).run(testUserId, `msg_${Date.now()}@walkfintech.pt`, now, now);

  const createdBen = createBeneficiary({
    userId: testUserId,
    name: "Contacto Teste",
    bankName: "Banco Teste",
    accountIdentifier: "PT50000201231234567890154",
    currency: "EUR",
    country: "PT",
  });

  const demoUser = { id: testUserId };
  const demoBeneficiary = { id: createdBen.id };

  it("cria conversa autorizada, envia e persiste mensagens e recupera histórico", () => {
    const conv = getConversationWithMessages(demoUser.id, demoBeneficiary.id);
    expect(conv).not.toBeNull();

    const sent = sendMessage({
      userId: demoUser.id,
      contactId: demoBeneficiary.id,
      body: "Olá! Acabei de enviar a transferência.",
      clientMessageId: `test_msg_${Date.now()}`,
    });

    expect(sent.ok).toBe(true);
    if (sent.ok) {
      expect(sent.deduplicated).toBe(false);
      expect(sent.message.body).toBe("Olá! Acabei de enviar a transferência.");
    }

    const reopened = getConversationWithMessages(demoUser.id, demoBeneficiary.id);
    expect(reopened).not.toBeNull();
    expect(
      reopened?.messages.some(
        (m) => m.body === "Olá! Acabei de enviar a transferência."
      )
    ).toBe(true);

    const list = listConversations(demoUser.id);
    expect(list.some((c) => c.contactId === demoBeneficiary.id)).toBe(true);
  });

  it("impede acesso a contactos/conversas de outros utilizadores", () => {
    const otherUserId = "user_non_existent_isolation_check";
    const conv = getConversationWithMessages(otherUserId, demoBeneficiary.id);
    expect(conv).toBeNull();

    const res = sendMessage({
      userId: otherUserId,
      contactId: demoBeneficiary.id,
      body: "Tentativa não autorizada",
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.status).toBe(404);
    }
  });

  it("valida mensagens vazias ou demasiado longas e previne duplicados", () => {
    const emptyRes = sendMessage({
      userId: demoUser.id,
      contactId: demoBeneficiary.id,
      body: "   ",
    });
    expect(emptyRes.ok).toBe(false);

    const longRes = sendMessage({
      userId: demoUser.id,
      contactId: demoBeneficiary.id,
      body: "a".repeat(MAX_MESSAGE_LENGTH + 1),
    });
    expect(longRes.ok).toBe(false);

    const dedupKey = `dedup_${Date.now()}`;
    const first = sendMessage({
      userId: demoUser.id,
      contactId: demoBeneficiary.id,
      body: "Mensagem única",
      clientMessageId: dedupKey,
    });
    const second = sendMessage({
      userId: demoUser.id,
      contactId: demoBeneficiary.id,
      body: "Mensagem única",
      clientMessageId: dedupKey,
    });

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    if (second.ok) {
      expect(second.deduplicated).toBe(true);
    }
  });
});
