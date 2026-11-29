import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import {
  DELETE as deleteProfile,
  GET as getProfile,
  PATCH as patchProfile,
} from "@/app/api/profile/route";
import { GET as exportProfile } from "@/app/api/profile/export/route";
import { getDb, resetDbConnectionForTests } from "@/lib/db";
import { resetRateLimitsForTests } from "@/lib/security/rate-limit";
import {
  authenticateUser,
  registerUser,
  revokeSessionByRawToken,
  SESSION_COOKIE_NAME,
} from "@/lib/services/auth.service";
import {
  creditSyntheticDemoFunds,
  getUserAccounts,
} from "@/lib/services/ledger.service";
import { createUserCard, listUserCards } from "@/lib/services/card.service";

function makeReq(
  url: string,
  opts: {
    method?: string;
    token?: string;
    body?: unknown;
  } = {}
): NextRequest {
  const headers: Record<string, string> = {
    origin: "http://localhost:3000",
    host: "localhost:3000",
  };
  if (opts.token) {
    headers.cookie = `${SESSION_COOKIE_NAME}=${opts.token}`;
  }
  if (opts.body !== undefined) {
    headers["content-type"] = "application/json";
  }
  return new NextRequest(url, {
    method: opts.method ?? "GET",
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
}

// Valid minimal 1x1 PNG base64 data URL
const VALID_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

describe("Profile API, Persistence, Validation, Photo Upload, Isolation & Account Closure", () => {
  beforeEach(() => {
    process.env.WALK_DB_PATH = ":memory:";
    resetDbConnectionForTests();
    resetRateLimitsForTests();
  });

  it("blocks unauthenticated requests on GET, PATCH, DELETE /api/profile and /api/profile/export", async () => {
    const rGet = await getProfile(makeReq("http://localhost:3000/api/profile"));
    const rPatch = await patchProfile(
      makeReq("http://localhost:3000/api/profile", {
        method: "PATCH",
        body: { fullName: "Intruso" },
      })
    );
    const rDelete = await deleteProfile(
      makeReq("http://localhost:3000/api/profile", {
        method: "DELETE",
        body: { currentPassword: "x", confirmationText: "ENCERRAR" },
      })
    );
    const rExport = await exportProfile(
      makeReq("http://localhost:3000/api/profile/export")
    );

    expect(rGet.status).toBe(401);
    expect(rPatch.status).toBe(401);
    expect(rDelete.status).toBe(401);
    expect(rExport.status).toBe(401);
  });

  it("loads authenticated profile, persists personal edits & photo, and survives reload", async () => {
    const reg = registerUser({
      fullName: "Joana Mendes",
      email: "joana@walk.test",
      password: "StrongPassword2026!",
      country: "Portugal",
      ipAddress: "10.0.0.1",
      userAgent: "Chrome/130 Macintosh",
    });

    // Initial GET
    const initialRes = await getProfile(
      makeReq("http://localhost:3000/api/profile", { token: reg.sessionToken })
    );
    expect(initialRes.status).toBe(200);
    const initialData = await initialRes.json();
    expect(initialData.user.fullName).toBe("Joana Mendes");
    expect(initialData.user.avatarUrl).toBeNull();
    expect(initialData.user.verificationStatus).toBe("demo_only");
    expect(initialData.summary.activeSessionsCount).toBe(1);
    expect(initialData.summary.accountsCount).toBe(4);

    // Update name, photo, phone, country, language, timezone
    const patchRes = await patchProfile(
      makeReq("http://localhost:3000/api/profile", {
        method: "PATCH",
        token: reg.sessionToken,
        body: {
          fullName: "Joana Silva Mendes",
          avatarUrl: VALID_PNG_DATA_URL,
          phone: "+351 912 345 678",
          country: "Moçambique",
          preferredLanguage: "pt-MZ",
          timezone: "Africa/Maputo",
        },
      })
    );
    expect(patchRes.status).toBe(200);
    const patchData = await patchRes.json();
    expect(patchData.user.fullName).toBe("Joana Silva Mendes");
    expect(patchData.user.avatarUrl).toBe(VALID_PNG_DATA_URL);
    expect(patchData.user.phone).toBe("+351 912 345 678");
    expect(patchData.user.country).toBe("Moçambique");
    expect(patchData.user.preferredLanguage).toBe("pt-MZ");
    expect(patchData.user.timezone).toBe("Africa/Maputo");

    // Reload from server confirms persistence
    const reloadRes = await getProfile(
      makeReq("http://localhost:3000/api/profile", { token: reg.sessionToken })
    );
    const reloadData = await reloadRes.json();
    expect(reloadData.user.fullName).toBe("Joana Silva Mendes");
    expect(reloadData.user.avatarUrl).toBe(VALID_PNG_DATA_URL);
    expect(reloadData.user.timezone).toBe("Africa/Maputo");

    // Remove photo cleanly
    const removePhotoRes = await patchProfile(
      makeReq("http://localhost:3000/api/profile", {
        method: "PATCH",
        token: reg.sessionToken,
        body: { avatarUrl: null },
      })
    );
    expect(removePhotoRes.status).toBe(200);
    const removePhotoData = await removePhotoRes.json();
    expect(removePhotoData.user.avatarUrl).toBeNull();
  });

  it("rejects invalid fields, XSS/SVG avatar payloads, and preserves prior persisted state", async () => {
    const reg = registerUser({
      fullName: "Miguel Costa",
      email: "miguel@walk.test",
      password: "StrongPassword2026!",
      country: "Portugal",
      ipAddress: "10.0.0.1",
      userAgent: "Chrome/130",
    });

    // Too-short name + invalid phone
    const badRes = await patchProfile(
      makeReq("http://localhost:3000/api/profile", {
        method: "PATCH",
        token: reg.sessionToken,
        body: {
          fullName: "M",
          phone: "abc-not-a-phone!!!",
          timezone: "Mars/Olympus_Mons",
        },
      })
    );
    expect(badRes.status).toBe(400);
    const badJson = await badRes.json();
    expect(badJson.fieldErrors.fullName).toBeDefined();
    expect(badJson.fieldErrors.phone).toBeDefined();
    expect(badJson.fieldErrors.timezone).toBeDefined();

    // Reject SVG/script data URL for avatar
    const xssAvatarRes = await patchProfile(
      makeReq("http://localhost:3000/api/profile", {
        method: "PATCH",
        token: reg.sessionToken,
        body: {
          avatarUrl: "data:image/svg+xml;base64,PHN2Zy8+",
        },
      })
    );
    expect(xssAvatarRes.status).toBe(400);

    // Persisted record remains completely untouched
    const checkRes = await getProfile(
      makeReq("http://localhost:3000/api/profile", { token: reg.sessionToken })
    );
    const checkData = await checkRes.json();
    expect(checkData.user.fullName).toBe("Miguel Costa");
    expect(checkData.user.avatarUrl).toBeNull();
  });

  it("changing displayCurrency and preferences NEVER alters accounting balances or ledger entries", async () => {
    const reg = registerUser({
      fullName: "Carla Nunes",
      email: "carla@walk.test",
      password: "StrongPassword2026!",
      country: "Portugal",
      ipAddress: "10.0.0.1",
      userAgent: "Chrome/130",
    });

    creditSyntheticDemoFunds({
      userId: reg.user.id,
      currency: "EUR",
      amountMinor: 125_000,
    });
    creditSyntheticDemoFunds({
      userId: reg.user.id,
      currency: "USD",
      amountMinor: 50_000,
    });

    const balancesBefore = Object.fromEntries(
      getUserAccounts(reg.user.id).map((a) => [a.currency, a.balanceMinor])
    );
    const ledgerCountBefore = Number(
      (
        getDb()
          .prepare("SELECT COUNT(*) as c FROM ledger_entries")
          .get() as { c: number }
      ).c
    );

    const res = await patchProfile(
      makeReq("http://localhost:3000/api/profile", {
        method: "PATCH",
        token: reg.sessionToken,
        body: {
          displayCurrency: "MZN",
          hideBalancesDefault: true,
          notifyTransactions: false,
          notifySecurity: true,
          notifyFxAlerts: true,
          compactMode: true,
          dailyTransferLimitMinor: 750_000,
        },
      })
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.user.displayCurrency).toBe("MZN");
    expect(data.user.hideBalancesDefault).toBe(true);
    expect(data.user.notifyTransactions).toBe(false);
    expect(data.user.notifyFxAlerts).toBe(true);
    expect(data.user.compactMode).toBe(true);
    expect(data.user.dailyTransferLimitMinor).toBe(750_000);

    const balancesAfter = Object.fromEntries(
      getUserAccounts(reg.user.id).map((a) => [a.currency, a.balanceMinor])
    );
    const ledgerCountAfter = Number(
      (
        getDb()
          .prepare("SELECT COUNT(*) as c FROM ledger_entries")
          .get() as { c: number }
      ).c
    );

    expect(balancesAfter).toEqual(balancesBefore);
    expect(ledgerCountAfter).toBe(ledgerCountBefore);
  });

  it("enforces strict cross-user isolation and rejects expired/revoked sessions with 401", async () => {
    const userA = registerUser({
      fullName: "Utilizador A",
      email: "usera@walk.test",
      password: "StrongPassword2026!",
      country: "Portugal",
      ipAddress: "10.0.0.1",
      userAgent: "Chrome/130",
    });
    const userB = registerUser({
      fullName: "Utilizador B",
      email: "userb@walk.test",
      password: "StrongPassword2026!",
      country: "Reino Unido",
      ipAddress: "10.0.0.2",
      userAgent: "Safari/17",
    });

    // User A edits profile
    await patchProfile(
      makeReq("http://localhost:3000/api/profile", {
        method: "PATCH",
        token: userA.sessionToken,
        body: {
          fullName: "Utilizador A Editado",
          avatarUrl: VALID_PNG_DATA_URL,
          phone: "+351 900 111 222",
        },
      })
    );

    // User B only sees User B's untouched data
    const bProfileRes = await getProfile(
      makeReq("http://localhost:3000/api/profile", { token: userB.sessionToken })
    );
    const bData = await bProfileRes.json();
    expect(bData.user.id).toBe(userB.user.id);
    expect(bData.user.fullName).toBe("Utilizador B");
    expect(bData.user.avatarUrl).toBeNull();
    expect(bData.user.phone).toBeNull();

    // User B export contains ONLY User B
    const bExportRes = await exportProfile(
      makeReq("http://localhost:3000/api/profile/export", {
        token: userB.sessionToken,
      })
    );
    expect(bExportRes.status).toBe(200);
    const bExport = await bExportRes.json();
    expect(bExport.profile.email).toBe("userb@walk.test");
    expect(JSON.stringify(bExport)).not.toContain("usera@walk.test");

    // Revoke User A's session -> subsequent requests return 401
    revokeSessionByRawToken(userA.sessionToken);
    const expiredGet = await getProfile(
      makeReq("http://localhost:3000/api/profile", { token: userA.sessionToken })
    );
    const expiredPatch = await patchProfile(
      makeReq("http://localhost:3000/api/profile", {
        method: "PATCH",
        token: userA.sessionToken,
        body: { fullName: "Após Revogação" },
      })
    );
    expect(expiredGet.status).toBe(401);
    expect(expiredPatch.status).toBe(401);
  });

  it("protects demo account from closure and closes user-owned account with password validation", async () => {
    // 1. Demo account cannot be closed
    const demo = authenticateUser({
      email: "daniel@walk.demo",
      password: "WalkDemo2026!",
      rememberMe: false,
      ipAddress: "10.0.0.1",
      userAgent: "Chrome/130",
    });
    const demoClose = await deleteProfile(
      makeReq("http://localhost:3000/api/profile", {
        method: "DELETE",
        token: demo.sessionToken,
        body: {
          currentPassword: "WalkDemo2026!",
          confirmationText: "ENCERRAR",
        },
      })
    );
    expect(demoClose.status).toBe(400);

    // 2. Own account requires valid password & exact confirmation text
    const own = registerUser({
      fullName: "Conta Temporária",
      email: "temp@walk.test",
      password: "StrongPassword2026!",
      country: "Portugal",
      ipAddress: "10.0.0.1",
      userAgent: "Chrome/130",
    });
    const ownAccount = getUserAccounts(own.user.id)[0];
    createUserCard({
      userId: own.user.id,
      accountId: ownAccount.id,
      label: "Cartão Teste",
      tier: "walk_dark",
      kind: "virtual",
      material: "carbon",
      accent: "emerald",
      monthlyLimitMinor: 100_000,
      dailyLimitMinor: 50_000,
    });

    const wrongPw = await deleteProfile(
      makeReq("http://localhost:3000/api/profile", {
        method: "DELETE",
        token: own.sessionToken,
        body: {
          currentPassword: "WrongPassword123!",
          confirmationText: "ENCERRAR",
        },
      })
    );
    expect(wrongPw.status).toBe(400);

    const okClose = await deleteProfile(
      makeReq("http://localhost:3000/api/profile", {
        method: "DELETE",
        token: own.sessionToken,
        body: {
          currentPassword: "StrongPassword2026!",
          confirmationText: "ENCERRAR",
        },
      })
    );
    expect(okClose.status).toBe(200);
    const closeJson = await okClose.json();
    expect(closeJson.closed).toBe(true);

    // Session immediately rejected after closure
    const afterCloseGet = await getProfile(
      makeReq("http://localhost:3000/api/profile", { token: own.sessionToken })
    );
    expect(afterCloseGet.status).toBe(401);

    // Cards were cancelled
    const cards = listUserCards(own.user.id);
    expect(cards.every((c) => c.status === "cancelled")).toBe(true);

    // Login is permanently rejected for closed account
    expect(() =>
      authenticateUser({
        email: "temp@walk.test",
        password: "StrongPassword2026!",
        rememberMe: false,
        ipAddress: "10.0.0.1",
        userAgent: "Chrome/130",
      })
    ).toThrow(/encerrada/i);
  });
});
