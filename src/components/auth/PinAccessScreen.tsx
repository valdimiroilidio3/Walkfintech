"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Loader2, Lock, ScanFace, ShieldAlert } from "lucide-react";
import {
  installIframeAuthFetchPatch,
  isEmbeddedInIframe,
  setIframeFallbackToken,
} from "@/lib/client-auth";
import type { QuickAccessPublicContext } from "@/lib/services/pin.service";
import {
  authenticateWithPlatformBiometrics,
  isPlatformBiometricSupported,
} from "@/lib/webauthn-client";
import {
  AuthBackButton,
  AuthButton,
  AuthCardTransition,
  AuthFeedback,
} from "./AuthPrimitives";
import { PinDotsIndicator, PinKeypad } from "./PinKeypad";

export function PinAccessScreen({
  initialQuickAccess,
}: {
  initialQuickAccess: QuickAccessPublicContext | null;
}) {
  const [quickAccess, setQuickAccess] = useState<QuickAccessPublicContext | null>(
    initialQuickAccess
  );
  const [pin, setPin] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [biometricSupported, setBiometricSupported] = useState(false);
  const [biometricLoading, setBiometricLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [lockoutSeconds, setLockoutSeconds] = useState(
    initialQuickAccess?.retryAfterSeconds ?? 0
  );
  const [revoked, setRevoked] = useState(false);
  const [switchingAccount, setSwitchingAccount] = useState(false);

  const submittingRef = useRef(false);

  // Detect real platform WebAuthn support (never fake biometrics)
  useEffect(() => {
    let mounted = true;
    void isPlatformBiometricSupported().then((supported) => {
      if (mounted) setBiometricSupported(supported);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Countdown server-enforced progressive lockout timer
  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = setInterval(() => {
      setLockoutSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [lockoutSeconds]);

  const biometricReady = Boolean(
    quickAccess &&
      !revoked &&
      quickAccess.hasBiometricCredential &&
      biometricSupported
  );

  const verifyPinOnServer = useCallback(async (candidatePin: string) => {
    if (submittingRef.current || candidatePin.length !== 4) return;

    submittingRef.current = true;
    setSubmitting(true);
    setError(null);

    try {
      const inIframe = isEmbeddedInIframe();
      const res = await fetch("/api/auth/pin/verify", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pin: candidatePin,
          iframeFallback: inIframe,
        }),
      });

      const data = (await res.json().catch(() => null)) as {
        error?: string;
        code?: string;
        remainingAttempts?: number;
        retryAfterSeconds?: number;
        revoked?: boolean;
        user?: { onboardingCompleted?: boolean };
        fallbackSessionToken?: string;
      } | null;

      if (!res.ok || !data?.user) {
        // Always clear PIN immediately after any invalid attempt
        setPin("");
        setShakeKey((k) => k + 1);
        setError(data?.error || "PIN incorreto. Tenta novamente.");

        if (typeof data?.retryAfterSeconds === "number" && data.retryAfterSeconds > 0) {
          setLockoutSeconds(data.retryAfterSeconds);
        }
        if (data?.revoked || data?.code === "PIN_REVOKED" || data?.code === "QUICK_ACCESS_UNAVAILABLE") {
          setRevoked(true);
          setQuickAccess(null);
        } else if (typeof data?.remainingAttempts === "number") {
          setQuickAccess((prev) =>
            prev
              ? { ...prev, remainingAttempts: data.remainingAttempts! }
              : prev
          );
        }
        return;
      }

      if (inIframe && typeof data.fallbackSessionToken === "string") {
        setIframeFallbackToken(data.fallbackSessionToken);
        installIframeAuthFetchPatch();
      } else {
        setIframeFallbackToken(null);
      }

      setSuccessMessage("PIN validado. A abrir a tua conta WALK...");
      const nextPath = data.user.onboardingCompleted ? "/app" : "/onboarding";
      window.location.assign(nextPath);
    } catch {
      setPin("");
      setShakeKey((k) => k + 1);
      setError(
        "Erro de rede ao validar o PIN. Verifica a tua ligação e tenta novamente."
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, []);

  const handleDigit = useCallback(
    (digit: string) => {
      if (submitting || lockoutSeconds > 0 || !quickAccess || revoked) return;
      if (!/^\d$/.test(digit)) return;
      setError(null);
      setPin((prev) => {
        if (prev.length >= 4) return prev;
        const next = prev + digit;
        if (next.length === 4) {
          void verifyPinOnServer(next);
        }
        return next;
      });
    },
    [lockoutSeconds, quickAccess, revoked, submitting, verifyPinOnServer]
  );

  const handleDelete = useCallback(() => {
    if (submitting || lockoutSeconds > 0) return;
    setError(null);
    setPin((prev) => prev.slice(0, -1));
  }, [lockoutSeconds, submitting]);

  // Physical keyboard support (0-9, Backspace, Escape)
  useEffect(() => {
    if (!quickAccess || revoked) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleDelete();
      } else if (e.key === "Escape") {
        e.preventDefault();
        setPin("");
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleDelete, handleDigit, quickAccess, revoked]);

  async function handleBiometricUnlock() {
    if (!biometricReady || submittingRef.current || biometricLoading) return;
    submittingRef.current = true;
    setBiometricLoading(true);
    setError(null);

    try {
      const inIframe = isEmbeddedInIframe();
      const result = await authenticateWithPlatformBiometrics(inIframe);
      if (!result.ok) {
        setError(result.error);
        return;
      }

      if (inIframe && result.fallbackSessionToken) {
        setIframeFallbackToken(result.fallbackSessionToken);
        installIframeAuthFetchPatch();
      } else {
        setIframeFallbackToken(null);
      }

      setSuccessMessage("Identidade biométrica validada. A abrir a WALK...");
      const nextPath = result.user.onboardingCompleted ? "/app" : "/onboarding";
      window.location.assign(nextPath);
    } finally {
      submittingRef.current = false;
      setBiometricLoading(false);
    }
  }

  async function handleForgetDevice() {
    if (switchingAccount) return;
    setSwitchingAccount(true);
    try {
      await fetch("/api/auth/pin", {
        method: "DELETE",
        credentials: "include",
      });
    } finally {
      window.location.assign("/entrar");
    }
  }

  /* ==========================================================================
   * NO VALID DEVICE CREDENTIAL — refuse quick PIN honestly
   * ======================================================================== */
  if (!quickAccess || revoked) {
    return (
      <div className="mx-auto w-full max-w-[420px]">
        <AuthCardTransition className="space-y-6 text-center">
          <div className="flex justify-start">
            <AuthBackButton href="/entrar" label="Voltar ao login" />
          </div>

          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[#F2F6F3] text-[#075B3C]">
            <ShieldAlert className="h-9 w-9" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <h1 className="text-[1.65rem] font-bold tracking-[-0.025em] text-[#050807]">
              Entrar com PIN
            </h1>
            <p className="text-sm leading-relaxed text-[#5B6660]">
              {error ||
                "O acesso rápido por PIN requer uma credencial previamente autenticada e vinculada a este dispositivo."}
            </p>
          </div>

          <div className="space-y-3 pt-1">
            <Link
              href="/entrar"
              className="inline-flex min-h-[52px] w-full items-center justify-center rounded-full bg-[#075B3C] px-6 text-[15px] font-semibold text-[#FFFFFF] shadow-[0_8px_22px_rgba(7,91,60,0.22)] transition-colors hover:bg-[#087A4B]"
            >
              Entrar com palavra-passe
            </Link>
            <Link
              href="/registar"
              className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full border border-[#DCE2DF] bg-[#FFFFFF] px-6 text-sm font-semibold text-[#050807] transition-colors hover:bg-[#F5F7F6]"
            >
              Criar conta
            </Link>
          </div>
        </AuthCardTransition>
      </div>
    );
  }

  /* ==========================================================================
   * VALID BOUND DEVICE CREDENTIAL — Minimalist White PIN Pad (Ref Image 1 & 2)
   * ======================================================================== */
  return (
    <div className="mx-auto w-full max-w-[420px]">
      <AuthCardTransition className="space-y-6">
        <div className="flex items-center justify-between">
          <AuthBackButton
            href="/entrar"
            label="Voltar ao início de sessão com palavra-passe"
          />
          <span className="rounded-full border border-[#E6ECE9] bg-[#F5F7F6] px-3 py-1 text-xs font-medium text-[#48524D]">
            {quickAccess.maskedEmail}
          </span>
        </div>

        {/* Padlock + subtle biometric badge inspired by Reference Image 1 Panel 3 */}
        <div className="flex flex-col items-center space-y-4 text-center">
          <div className="relative flex h-24 w-24 items-center justify-center rounded-full bg-[#ECF5EF]">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#075B3C] text-[#FFFFFF] shadow-[0_10px_24px_rgba(7,91,60,0.26)]">
              <Lock className="h-7 w-7" aria-hidden="true" />
            </div>
            {biometricReady && (
              <span
                aria-hidden="true"
                className="absolute bottom-2 right-1.5 flex h-8 w-8 items-center justify-center rounded-xl border border-[#E2E8E5] bg-[#FFFFFF] text-[#075B3C] shadow-sm"
              >
                <ScanFace className="h-4 w-4" />
              </span>
            )}
          </div>

          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#075B3C]">
              Bem-vindo de volta, {quickAccess.firstName}
            </p>
            <h1 className="text-[1.65rem] font-bold tracking-[-0.025em] text-[#050807]">
              Entrar com PIN
            </h1>
            <p className="text-sm text-[#5B6660]">
              Digite o seu PIN de 4 dígitos para aceder à sua conta.
            </p>
          </div>
        </div>

        {/* 4 Masked Dot Indicators (never shows real digits) */}
        <div className="space-y-3">
          <PinDotsIndicator
            filledCount={pin.length}
            hasError={Boolean(error)}
            shakeKey={shakeKey}
            isComplete={pin.length === 4 && !error}
          />

          {submitting && (
            <div
              role="status"
              className="flex items-center justify-center gap-2 text-xs font-medium text-[#075B3C]"
            >
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              <span>A validar PIN no servidor...</span>
            </div>
          )}

          {lockoutSeconds > 0 && (
            <AuthFeedback
              tone="warning"
              title={`Acesso temporariamente bloqueado (${lockoutSeconds}s)`}
              description="Demasiadas tentativas incorretas. Aguarda o fim do temporizador ou inicia sessão com a tua palavra-passe."
            />
          )}

          {error && lockoutSeconds === 0 && (
            <AuthFeedback
              tone="error"
              title="PIN incorreto"
              description={error}
            />
          )}

          {successMessage && (
            <AuthFeedback tone="success" title={successMessage} />
          )}
        </div>

        {/* Custom One-Hand Keypad */}
        <PinKeypad
          onDigit={handleDigit}
          onDelete={handleDelete}
          onBiometric={biometricReady ? handleBiometricUnlock : undefined}
          biometricAvailable={biometricReady}
          biometricLoading={biometricLoading}
          disabled={submitting || biometricLoading || lockoutSeconds > 0}
        />

        {/* Secondary Actions: Password Login, Forgot PIN, Not You */}
        <div className="space-y-2.5 border-t border-[#EAEEEC] pt-4 text-center">
          <div className="flex items-center justify-center gap-3 text-xs font-medium text-[#5B6660]">
            <Link
              href="/entrar?reset_pin=1"
              className="rounded px-1.5 py-1 text-[#075B3C] transition-colors hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#075B3C]"
            >
              Esqueceu o PIN?
            </Link>
            <span aria-hidden="true" className="text-[#CBD5D0]">
              |
            </span>
            <button
              type="button"
              disabled={switchingAccount}
              onClick={handleForgetDevice}
              className="cursor-pointer rounded px-1.5 py-1 text-[#5B6660] transition-colors hover:text-[#050807] hover:underline underline-offset-4 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#075B3C]"
            >
              Não é você?
            </button>
          </div>

          <AuthButton
            type="button"
            variant="ghost"
            size="md"
            onClick={() => window.location.assign("/entrar")}
          >
            Entrar com palavra-passe
          </AuthButton>
        </div>
      </AuthCardTransition>
    </div>
  );
}
