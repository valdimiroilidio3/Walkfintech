import crypto from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import {
  resolveProviderEnvironment,
  verifyHmacSha256WebhookSignature,
} from "../src/lib/providers/payment-provider";

describe("Phase 6: Payment Provider Architecture & Sandbox Safety", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("defaults to demo mode when WALK_PAYMENT_ENV is unset", () => {
    delete process.env.WALK_PAYMENT_ENV;
    expect(resolveProviderEnvironment()).toBe("demo");
  });

  it("blocks live real-money mode explicitly", () => {
    process.env.WALK_PAYMENT_ENV = "live";
    expect(() => resolveProviderEnvironment()).toThrow("LIVE_PAYMENTS_BLOCKED");
  });

  it("allows sandbox mode when explicitly configured", () => {
    process.env.WALK_PAYMENT_ENV = "sandbox";
    expect(resolveProviderEnvironment()).toBe("sandbox");
  });

  it("verifies valid HMAC-SHA256 webhook signatures and rejects tampered payloads", () => {
    const secret = "whsec_test_secret_123";
    const payload = JSON.stringify({ id: "evt_1", status: "completed" });
    const sig = crypto.createHmac("sha256", secret).update(payload, "utf8").digest("hex");

    expect(verifyHmacSha256WebhookSignature(payload, sig, secret)).toBe(true);
    expect(verifyHmacSha256WebhookSignature(payload + " ", sig, secret)).toBe(false);
    expect(verifyHmacSha256WebhookSignature(payload, "invalid", secret)).toBe(false);
  });
});
