import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import {
  GET as getProfile,
  PATCH as patchProfile,
} from "@/app/api/profile/route";
import { GET as getAuthMe } from "@/app/api/auth/me/route";
import { POST as postLogout } from "@/app/api/auth/logout/route";
import {
  clearSessionCookie,
  shouldUseIframeAuthGate,
} from "@/lib/api-helpers";
import { resetDbConnectionForTests } from "@/lib/db";
import {
  canCollectTechnicalAnalytics,
  canSendMarketingCommunications,
  clearTechnicalDiagnostics,
  getRecordedTechnicalDiagnostics,
  recordTechnicalDiagnostic,
} from "@/lib/privacy";
import {
  extractIdentityDraft,
  extractPreferencesDraft,
  getIdentityChangedFields,
  getPreferencesChangedFields,
  isValidUserProfilePayload,
  reconcileDraftWithServer,
  submitProfilePatch,
  validateIdentityDraft,
} from "@/lib/profile-form";
import { resetRateLimitsForTests } from "@/lib/security/rate-limit";
import {
  registerUser,
  SESSION_COOKIE_NAME,
} from "@/lib/services/auth.service";
import { createUserCard } from "@/lib/services/card.service";
import { getUserAccounts } from "@/lib/services/ledger.service";
import { listNotifications } from "@/lib/services/user.service";
import { AppContextProvider } from "@/components/app/AppContext";
import PerfilAppPage from "@/app/app/perfil/page";
import { ProfileSecuritySection } from "@/components/app/profile/ProfileSecuritySection";

function makeReq(
  url: string,
  opts: {
    method?: string;
    token?: string;
    rawBody?: string;
    body?: unknown;
    headers?: Record<string, string>;
  } = {}
): NextRequest {
  const headers: Record<string, string> = {
    origin: "http://localhost:3000",
    host: "localhost:3000",
    ...(opts.headers ?? {}),
  };
  if (opts.token) {
    headers.cookie = `${SESSION_COOKIE_NAME}=${opts.token}`;
  }
  const hasBody = opts.rawBody !== undefined || opts.body !== undefined;
  if (hasBody && !headers["content-type"]) {
    headers["content-type"] = "application/json";
  }
  return new NextRequest(url, {
    method: opts.method ?? "GET",
    headers,
    body:
      opts.rawBody !== undefined
        ? opts.rawBody
        : opts.body !== undefined
          ? JSON.stringify(opts.body)
          : undefined,
  });
}

describe("Melhoria 02 — Sincronização, Validação Estrita, Privacidade, Sessão e Acessibilidade", () => {
  beforeEach(() => {
    process.env.WALK_DB_PATH = ":memory:";
    delete process.env.WALK_MODE;
    resetDbConnectionForTests();
    resetRateLimitsForTests();
    clearTechnicalDiagnostics();
  });

  it("rejeita moedas não suportadas, telefones falsos, JSON malformado e tentativas de alterar campos protegidos (KYC/email/id)", async () => {
    const reg = registerUser({
      fullName: "Beatriz Lopes",
      email: "beatriz@walk.test",
      password: "StrongPassword2026!",
      country: "Portugal",
      ipAddress: "10.0.0.1",
      userAgent: "Chrome/130",
    });

    // 1. Unsupported currency
    const badCurrency = await patchProfile(
      makeReq("http://localhost:3000/api/profile", {
        method: "PATCH",
        token: reg.sessionToken,
        body: { displayCurrency: "BTC" },
      })
    );
    expect(badCurrency.status).toBe(400);
    const badCurrencyJson = await badCurrency.json();
    expect(badCurrencyJson.error).toMatch(/não suportada/i);

    // 2. Fake punctuation-only phone ("-------") rejected
    const fakePhone = await patchProfile(
      makeReq("http://localhost:3000/api/profile", {
        method: "PATCH",
        token: reg.sessionToken,
        body: { phone: "-------" },
      })
    );
    expect(fakePhone.status).toBe(400);
    const fakePhoneJson = await fakePhone.json();
    expect(fakePhoneJson.fieldErrors?.phone).toBeDefined();

    // 3. Protected fields (emailVerified, verificationStatus, id, email) rejected explicitly
    const tamper = await patchProfile(
      makeReq("http://localhost:3000/api/profile", {
        method: "PATCH",
        token: reg.sessionToken,
        body: {
          fullName: "Beatriz Lopes",
          emailVerified: true,
          verificationStatus: "verified",
          id: "usr_hijacked",
          email: "admin@walk.com",
        },
      })
    );
    expect(tamper.status).toBe(400);
    const tamperJson = await tamper.json();
    expect(tamperJson.fieldErrors?.emailVerified).toBeDefined();
    expect(tamperJson.fieldErrors?.verificationStatus).toBeDefined();
    expect(tamperJson.fieldErrors?.id).toBeDefined();

    // 4. Malformed JSON & empty body rejected cleanly
    const badJsonReq = await patchProfile(
      makeReq("http://localhost:3000/api/profile", {
        method: "PATCH",
        token: reg.sessionToken,
        rawBody: "{not-valid-json",
      })
    );
    expect(badJsonReq.status).toBe(400);

    const emptyReq = await patchProfile(
      makeReq("http://localhost:3000/api/profile", {
        method: "PATCH",
        token: reg.sessionToken,
        body: {},
      })
    );
    expect(emptyReq.status).toBe(400);

    // 5. Normalization collapses extraneous spaces without altering meaning
    const normalized = await patchProfile(
      makeReq("http://localhost:3000/api/profile", {
        method: "PATCH",
        token: reg.sessionToken,
        body: {
          fullName: "  Beatriz   Maria   Lopes  ",
          phone: "  +351   912  345 678  ",
        },
      })
    );
    expect(normalized.status).toBe(200);
    expect(normalized.headers.get("cache-control")).toBe("no-store");
    const normData = await normalized.json();
    expect(normData.user.fullName).toBe("Beatriz Maria Lopes");
    expect(normData.user.phone).toBe("+351 912 345 678");
    // Protected fields remain unchanged
    expect(normData.user.email).toBe("beatriz@walk.test");
    expect(normData.user.emailVerified).toBe(false);
    expect(normData.user.verificationStatus).toBe("demo_only");
    expect(normData.user.id).toBe(reg.user.id);
    // No sensitive secret fields leaked
    expect("passwordHash" in normData.user).toBe(false);
    expect("password_hash" in normData.user).toBe(false);
  });

  it("impede duplo clique, trata falha de rede e rejeita respostas inválidas da API sem falsos sucessos", async () => {
    const reg = registerUser({
      fullName: "Ricardo Silva",
      email: "ricardo@walk.test",
      password: "StrongPassword2026!",
      country: "Portugal",
      ipAddress: "10.0.0.1",
      userAgent: "Chrome/130",
    });

    // 1. Network failure
    const lock = { current: false };
    const netResult = await submitProfilePatch({
      payload: { fullName: "Ricardo Novo" },
      inFlightLock: lock,
      fetchImpl: vi.fn().mockRejectedValue(new TypeError("Failed to fetch")),
    });
    expect(netResult.status).toBe("error");
    if (netResult.status === "error") {
      expect(netResult.kind).toBe("network");
    }
    expect(lock.current).toBe(false);

    // 2. Non-JSON 200 gateway error page -> invalid_response (no false success!)
    const htmlRes = new Response("<html>502 Bad Gateway</html>", {
      status: 200,
      headers: { "content-type": "text/html" },
    });
    const nonJsonResult = await submitProfilePatch({
      payload: { fullName: "Ricardo Novo" },
      inFlightLock: lock,
      fetchImpl: vi.fn().mockResolvedValue(htmlRes),
    });
    expect(nonJsonResult.status).toBe("error");
    if (nonJsonResult.status === "error") {
      expect(nonJsonResult.kind).toBe("invalid_response");
    }

    // 3. JSON 200 missing valid UserProfile -> invalid_response (no context corruption!)
    const partialRes = new Response(JSON.stringify({ ok: true, user: { id: "" } }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
    const invalidShapeResult = await submitProfilePatch({
      payload: { fullName: "Ricardo Novo" },
      inFlightLock: lock,
      fetchImpl: vi.fn().mockResolvedValue(partialRes),
    });
    expect(invalidShapeResult.status).toBe("error");
    if (invalidShapeResult.status === "error") {
      expect(invalidShapeResult.kind).toBe("invalid_response");
    }

    // 4. Double click while request in flight -> only 1 fetch call fires
    let resolveFetch!: (res: Response) => void;
    const delayedFetch = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        })
    );

    const firstPromise = submitProfilePatch({
      payload: { fullName: "Ricardo Confirmado" },
      inFlightLock: lock,
      fetchImpl: delayedFetch,
    });
    const secondPromise = submitProfilePatch({
      payload: { fullName: "Ricardo Confirmado" },
      inFlightLock: lock,
      fetchImpl: delayedFetch,
    });

    const secondResult = await secondPromise;
    expect(secondResult.status).toBe("skipped_duplicate");
    expect(delayedFetch).toHaveBeenCalledTimes(1);

    resolveFetch(
      new Response(
        JSON.stringify({
          user: { ...reg.user, fullName: "Ricardo Confirmado" },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      )
    );
    const firstResult = await firstPromise;
    expect(firstResult.status).toBe("success");
    expect(lock.current).toBe(false);
    if (firstResult.status === "success") {
      expect(isValidUserProfilePayload(firstResult.user)).toBe(true);
      expect(firstResult.user.fullName).toBe("Ricardo Confirmado");
    }
  });

  it("sincroniza rascunhos com o contexto sem apagar alterações por guardar e suporta cancelamento limpo", () => {
    const reg = registerUser({
      fullName: "Inês Duarte",
      email: "ines@walk.test",
      password: "StrongPassword2026!",
      country: "Portugal",
      ipAddress: "10.0.0.1",
      userAgent: "Chrome/130",
    });

    const baseDraft = extractIdentityDraft(reg.user);
    expect(getIdentityChangedFields(baseDraft, reg.user)).toHaveLength(0);

    // User starts editing name & phone
    const editedDraft = {
      ...baseDraft,
      fullName: "Inês Ferreira Duarte",
      phone: "+351 914 000 111",
    };
    const changes = getIdentityChangedFields(editedDraft, reg.user);
    expect(changes.map((c) => c.field)).toEqual(["fullName", "phone"]);
    expect(Object.keys(validateIdentityDraft(editedDraft))).toHaveLength(0);

    // Server updates user externally (e.g. country changed) while user has unsaved edits -> preserve unsaved edits!
    const updatedServerUser = { ...reg.user, country: "Espanha" };
    const preserved = reconcileDraftWithServer(
      editedDraft,
      extractIdentityDraft(updatedServerUser),
      true
    );
    expect(preserved.preservedUnsavedEdits).toBe(true);
    expect(preserved.draft.fullName).toBe("Inês Ferreira Duarte");
    expect(preserved.draft.phone).toBe("+351 914 000 111");

    // When NOT dirty, server update smoothly syncs the form
    const synced = reconcileDraftWithServer(
      baseDraft,
      extractIdentityDraft(updatedServerUser),
      false
    );
    expect(synced.preservedUnsavedEdits).toBe(false);
    expect(synced.draft.country).toBe("Espanha");

    // Cancel reverts cleanly back to server baseline with 0 pending changes
    const cancelled = extractIdentityDraft(updatedServerUser);
    expect(getIdentityChangedFields(cancelled, updatedServerUser)).toHaveLength(0);

    // Same for preferences draft
    const prefsDraft = {
      ...extractPreferencesDraft(reg.user),
      displayCurrency: "GBP" as const,
      hideBalancesDefault: true,
    };
    expect(
      getPreferencesChangedFields(prefsDraft, reg.user).map((c) => c.field)
    ).toEqual(["displayCurrency", "hideBalancesDefault"]);
  });

  it("mantém consentimentos de métricas técnicas e marketing independentes e aplica preferência real de notificações", async () => {
    const reg = registerUser({
      fullName: "Nuno Tavares",
      email: "nuno@walk.test",
      password: "StrongPassword2026!",
      country: "Portugal",
      ipAddress: "10.0.0.1",
      userAgent: "Chrome/130",
    });

    // Set analyticsConsent=false AND marketingConsent=true AND notifyTransactions=false
    const res = await patchProfile(
      makeReq("http://localhost:3000/api/profile", {
        method: "PATCH",
        token: reg.sessionToken,
        body: {
          analyticsConsent: false,
          marketingConsent: true,
          notifyTransactions: false,
        },
      })
    );
    expect(res.status).toBe(200);
    const updated = (await res.json()).user;
    expect(updated.analyticsConsent).toBe(false);
    expect(updated.marketingConsent).toBe(true);
    expect(updated.notifyTransactions).toBe(false);

    // Verify independent consent enforcement: marketing=true MUST NOT enable technical analytics!
    expect(canCollectTechnicalAnalytics(updated)).toBe(false);
    expect(canSendMarketingCommunications(updated)).toBe(true);
    expect(recordTechnicalDiagnostic(updated, "test_event", "perfil")).toBe(false);
    expect(getRecordedTechnicalDiagnostics()).toHaveLength(0);

    // Toggle analyticsConsent=true while marketingConsent=false -> reverse independence
    const res2 = await patchProfile(
      makeReq("http://localhost:3000/api/profile", {
        method: "PATCH",
        token: reg.sessionToken,
        body: {
          analyticsConsent: true,
          marketingConsent: false,
        },
      })
    );
    const updated2 = (await res2.json()).user;
    expect(canCollectTechnicalAnalytics(updated2)).toBe(true);
    expect(canSendMarketingCommunications(updated2)).toBe(false);
    expect(recordTechnicalDiagnostic(updated2, "profile_saved", "perfil")).toBe(true);
    expect(getRecordedTechnicalDiagnostics()).toHaveLength(1);

    // Verify notifyTransactions=false genuinely suppresses new card notifications
    const beforeCount = listNotifications(reg.user.id).items.length;
    const acc = getUserAccounts(reg.user.id)[0];
    createUserCard({
      userId: reg.user.id,
      accountId: acc.id,
      label: "Cartão Silencioso",
      tier: "walk_dark",
      kind: "virtual",
      material: "carbon",
      accent: "emerald",
      monthlyLimitMinor: 100_000,
      dailyLimitMinor: 50_000,
    });
    const afterCount = listNotifications(reg.user.id).items.length;
    expect(afterCount).toBe(beforeCount);
  });

  it("decide corretamente o redirecionamento de sessão top-level vs iframe e limpa cookies no logout", async () => {
    // Direct top-level browser visit (document) -> MUST redirect on server, NOT show AppAuthGate
    expect(
      shouldUseIframeAuthGate(new Headers({ "sec-fetch-dest": "document" }))
    ).toBe(false);
    // Crawler / curl without headers -> MUST redirect on server
    expect(shouldUseIframeAuthGate(new Headers())).toBe(false);
    // Embedded preview iframe in demo mode -> allows AppAuthGate
    expect(
      shouldUseIframeAuthGate(new Headers({ "sec-fetch-dest": "iframe" }))
    ).toBe(true);
    // Production mode NEVER enables iframe fallback gate
    process.env.WALK_MODE = "production";
    expect(
      shouldUseIframeAuthGate(new Headers({ "sec-fetch-dest": "iframe" }))
    ).toBe(false);
    delete process.env.WALK_MODE;

    // Logout revokes session server-side and clears HTTPS cookie variants
    const reg = registerUser({
      fullName: "Helena Borges",
      email: "helena@walk.test",
      password: "StrongPassword2026!",
      country: "Portugal",
      ipAddress: "10.0.0.1",
      userAgent: "Chrome/130",
    });

    const meBefore = await getAuthMe(
      makeReq("http://localhost:3000/api/auth/me", { token: reg.sessionToken })
    );
    expect(meBefore.status).toBe(200);
    expect(meBefore.headers.get("cache-control")).toBe("no-store");

    const logoutRes = await postLogout(
      makeReq("https://walkfintech.vercel.app/api/auth/logout", {
        method: "POST",
        token: reg.sessionToken,
        headers: {
          origin: "https://walkfintech.vercel.app",
          host: "walkfintech.vercel.app",
          "x-forwarded-proto": "https",
        },
      })
    );
    expect(logoutRes.status).toBe(200);
    const setCookies = logoutRes.headers.getSetCookie().join(" | ");
    expect(setCookies).toContain(`${SESSION_COOKIE_NAME}=`);
    expect(setCookies).toContain("Partitioned");
    expect(setCookies).toContain("SameSite=Lax");

    // Session immediately rejected after logout
    const meAfter = await getAuthMe(
      makeReq("http://localhost:3000/api/auth/me", { token: reg.sessionToken })
    );
    expect(meAfter.status).toBe(401);

    const profAfter = await getProfile(
      makeReq("http://localhost:3000/api/profile", { token: reg.sessionToken })
    );
    expect(profAfter.status).toBe(401);

    // Explicit clearSessionCookie helper check
    const dummyRes = NextResponse.json({ ok: true });
    clearSessionCookie(
      dummyRes,
      makeReq("https://walkfintech.vercel.app/api/auth/logout", {
        headers: { "x-forwarded-proto": "https" },
      })
    );
    expect(dummyRes.headers.getSetCookie().length).toBeGreaterThanOrEqual(3);
  });

  it("renderiza marcação acessível e responsiva em /app/perfil e ProfileSecuritySection", () => {
    const reg = registerUser({
      fullName: "Diogo Almeida",
      email: "diogo@walk.test",
      password: "StrongPassword2026!",
      country: "Portugal",
      ipAddress: "10.0.0.1",
      userAgent: "Chrome/130",
    });

    const perfilHtml = renderToStaticMarkup(
      <AppContextProvider initialUser={reg.user} initialUnreadCount={0}>
        <PerfilAppPage />
      </AppContextProvider>
    );

    // Accessible landmarks, headings, live status region, mobile touch targets & responsive layout
    expect(perfilHtml).toContain("Perfil e preferências");
    expect(perfilHtml).toContain('aria-label="Cabeçalho do perfil"');
    expect(perfilHtml).toContain('aria-label="Secções do perfil"');
    expect(perfilHtml).toContain('role="status"');
    expect(perfilHtml).toContain('aria-live="polite"');
    expect(perfilHtml).toContain('aria-current="page"');
    expect(perfilHtml).toContain("min-h-[44px]");
    expect(perfilHtml).toContain("Diogo Almeida");
    expect(perfilHtml).toContain("diogo@walk.test");
    expect(perfilHtml).toContain("Modo Demo · KYC não verificado");

    // Security section renders honest 2FA unavailable status & accessible headings
    const secHtml = renderToStaticMarkup(
      <ProfileSecuritySection
        user={reg.user}
        sessions={[
          {
            id: "ses_1",
            userId: reg.user.id,
            deviceLabel: "Chrome em macOS",
            userAgent: "Chrome/130 Macintosh",
            ipAddress: "127.0.0.1",
            createdAt: reg.user.createdAt,
            lastActiveAt: reg.user.createdAt,
            expiresAt: reg.user.createdAt,
            revokedAt: null,
            isCurrent: true,
          },
        ]}
        passkeys={[]}
        securityEvents={[]}
        loading={false}
        onRefresh={async () => {}}
        onSessionExpired={() => {}}
      />
    );
    expect(secHtml).toContain("Autenticação de dois fatores (2FA · TOTP / SMS)");
    expect(secHtml).toContain("Indisponível");
    expect(secHtml).toContain("Passkeys e autenticação biométrica (WebAuthn)");
    expect(secHtml).toContain("Encerramento da conta");
  });
});
