import { beforeEach, describe, expect, it } from "vitest";
import { resetDbConnectionForTests } from "@/lib/db";
import { parseIdentifier, phoneDigits, phoneMatches } from "@/lib/identifier";
import { resetRateLimitsForTests } from "@/lib/security/rate-limit";
import { authenticateUser, registerUser } from "@/lib/services/auth.service";
import { loginSchema } from "@/lib/validation";

const PASSWORD = "StrongPassword2026!";
const META = { ipAddress: "10.0.0.1", userAgent: "vitest-identifier" };

function register(email: string, phone: string | null) {
  return registerUser({
    fullName: "Identifier Tester",
    email,
    phone,
    password: PASSWORD,
    country: "Portugal",
    ...META,
  });
}

function login(identifier: string) {
  return authenticateUser({ email: identifier, password: PASSWORD, rememberMe: true, ...META });
}

describe("Login with any e-mail or phone formatting", () => {
  beforeEach(() => {
    process.env.WALK_DB_PATH = ":memory:";
    resetDbConnectionForTests();
    resetRateLimitsForTests();
  });

  it("parses the same number from every common format", () => {
    const variants = [
      "+351 912 345 678",
      "+351912345678",
      "00351912345678",
      "351 912 345 678",
      "(+351) 912-345-678",
      "912 345 678",
    ];
    for (const variant of variants) {
      expect(parseIdentifier(variant), variant).not.toBeNull();
    }
    expect(parseIdentifier("+351912345678")).toEqual({ kind: "phone", digits: "351912345678" });
    expect(parseIdentifier("00351912345678")).toEqual({ kind: "phone", digits: "351912345678" });
    expect(parseIdentifier("912345678")).toEqual({ kind: "phone", digits: "912345678" });
    expect(phoneDigits("+351 912 345 678")).toBe("351912345678");
  });

  it("folds non-ASCII digits instead of dropping them", () => {
    // Arabic-Indic ٩١٢٣٤٥٦٧٨ and fullwidth ９１２３４５６７８
    expect(parseIdentifier("٩١٢٣٤٥٦٧٨")).toEqual({ kind: "phone", digits: "912345678" });
    expect(parseIdentifier("９１２３４５６７８")).toEqual({ kind: "phone", digits: "912345678" });
  });

  it("normalizes e-mail casing and rejects junk", () => {
    expect(parseIdentifier("  Ana@Walk.TEST ")).toEqual({ kind: "email", value: "ana@walk.test" });
    expect(parseIdentifier("ana@")).toBeNull();
    expect(parseIdentifier("12345")).toBeNull();
    expect(parseIdentifier("+351 91 OLA 345")).toBeNull();
  });

  it("only matches a country-code-less number down to nine digits", () => {
    expect(phoneMatches("+351 912 345 678", "912345678")).toBe(true);
    expect(phoneMatches("+351 912 345 678", "351912345678")).toBe(true);
    expect(phoneMatches("912345678", "351912345678")).toBe(true);
    expect(phoneMatches("+351 912 345 678", "345678")).toBe(false);
    expect(phoneMatches("+351 912 345 678", "")).toBe(false);
  });

  it("logs in with the phone typed six different ways", () => {
    const reg = register("phone.login@walk.test", "+351 912 345 678");

    for (const variant of [
      "+351 912 345 678",
      "+351912345678",
      "00351912345678",
      "351 912 345 678",
      "(+351) 912-345-678",
      "912345678",
    ]) {
      expect(login(variant).user.id, variant).toBe(reg.user.id);
    }
  });

  it("logs in with the e-mail in any casing or surrounding spaces", () => {
    const reg = register("case.user@walk.test", null);
    for (const variant of ["case.user@walk.test", "CASE.User@WALK.test", "  case.user@walk.test  "]) {
      expect(login(variant).user.id, variant).toBe(reg.user.id);
    }
  });

  it("refuses to guess when the same local digits belong to two accounts", () => {
    register("amb.a@walk.test", "+351 912 345 678");
    register("amb.b@walk.test", "+44 912 345 678");

    expect(() => login("912345678")).toThrow(/incorretos/i);
    // With the country code there is no ambiguity.
    expect(login("+351 912 345 678").user.email).toBe("amb.a@walk.test");
    expect(login("+44 912 345 678").user.email).toBe("amb.b@walk.test");
  });

  it("accepts both identifier kinds at the API schema boundary", () => {
    for (const identifier of ["ana@walk.test", "+351 912 345 678", "912345678", "00351912345678"]) {
      const parsed = loginSchema.safeParse({ identifier, password: PASSWORD });
      expect(parsed.success, identifier).toBe(true);
    }
    expect(loginSchema.safeParse({ identifier: "+351", password: PASSWORD }).success).toBe(false);
    expect(loginSchema.safeParse({ identifier: "ana@", password: PASSWORD }).success).toBe(false);
  });
});
