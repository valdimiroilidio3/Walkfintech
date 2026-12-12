import { describe, expect, it } from "vitest";
import crypto from "node:crypto";
import {
  buildQrPayloadString,
  cancelQrPaymentRequest,
  createQrPaymentRequest,
  getOrCreatePersonalQrToken,
  listUserQrRequests,
  resolveQrPayload,
  rotatePersonalQrToken,
} from "@/lib/services/qr-pay.service";

describe("QR Pay SQLite Persistence & Authorization", () => {
  it("persists personal QR token and revokes previous token on rotation", () => {
    const userId = `usr_qr_${crypto.randomUUID()}`;
    const first = getOrCreatePersonalQrToken(userId);
    const same = getOrCreatePersonalQrToken(userId);
    expect(same.token).toBe(first.token);

    const rotated = rotatePersonalQrToken(userId);
    expect(rotated.token).not.toBe(first.token);
    expect(rotated.active).toBe(true);

    const oldPayload = buildQrPayloadString("walk_pay", first.token);
    expect(() => resolveQrPayload(oldPayload, `other_${crypto.randomUUID()}`)).toThrow(
      /inválido ou revogado/i,
    );
  });

  it("persists QR payment requests, enforces owner-only cancellation, and blocks cancelled requests", () => {
    const creatorId = `usr_creator_${crypto.randomUUID()}`;
    const otherUserId = `usr_other_${crypto.randomUUID()}`;

    const req = createQrPaymentRequest(creatorId, {
      amountCents: 2500,
      currency: "EUR",
      description: "Almoço",
    });

    const list = listUserQrRequests(creatorId);
    expect(list.some((r) => r.id === req.id && r.status === "pending")).toBe(true);

    expect(() => cancelQrPaymentRequest(req.id, otherUserId)).toThrow(
      /não encontrado/i,
    );

    const cancelled = cancelQrPaymentRequest(req.id, creatorId);
    expect(cancelled.status).toBe("cancelled");

    const reqPayload = buildQrPayloadString("walk_request", req.token);
    expect(() => resolveQrPayload(reqPayload, otherUserId)).toThrow(/cancelado/i);
  });
});
