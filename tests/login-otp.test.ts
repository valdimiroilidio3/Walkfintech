import { describe, expect, it } from "vitest";
import {
  issueLoginOtpChallenge,
  verifyLoginOtpChallenge,
} from "@/lib/services/login-otp.service";

describe("WALK Login OTP 6-digit Challenge", () => {
  it("rejects invalid, empty, or unknown challenge codes", async () => {
    const issued = await issueLoginOtpChallenge("user_otp_1", "otp1@walk.demo");
    expect(issued.challengeId).toMatch(/^otp_/);

    const wrong = verifyLoginOtpChallenge(issued.challengeId, "000000");
    expect(wrong.ok).toBe(false);

    const unknown = verifyLoginOtpChallenge("otp_nonexistent", "123456");
    expect(unknown.ok).toBe(false);
  });

  it("blocks after 5 failed attempts", async () => {
    const issued = await issueLoginOtpChallenge("user_otp_2", "otp2@walk.demo");
    for (let i = 0; i < 5; i++) {
      verifyLoginOtpChallenge(issued.challengeId, "000000");
    }
    const blocked = verifyLoginOtpChallenge(issued.challengeId, "000000");
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.error).toContain("Demasiadas tentativas");
    }
  });

  it("invalidates previous challenge when a new one is issued", async () => {
    const first = await issueLoginOtpChallenge("user_otp_3", "otp3@walk.demo");
    const second = await issueLoginOtpChallenge("user_otp_3", "otp3@walk.demo");
    expect(second.challengeId).not.toBe(first.challengeId);

    const oldCheck = verifyLoginOtpChallenge(first.challengeId, "123456");
    expect(oldCheck.ok).toBe(false);
  });
});
