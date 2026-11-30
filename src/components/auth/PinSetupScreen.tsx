"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Lock, ScanFace, ShieldCheck } from "lucide-react";
import {
  isPlatformBiometricSupported,
  registerPlatformBiometricCredential,
} from "@/lib/webauthn-client";
import {
  AuthBackButton,
  AuthButton,
  AuthCardTransition,
  AuthFeedback,
} from "./AuthPrimitives";
import { PinDotsIndicator, PinKeypad } from "./PinKeypad";

export type PinSetupStep = "create" | "confirm" | "biometric" | "done";

export function PinSetupScreen({
  initialStep = "create",
  userFirstName = "Cliente",
  alreadyHasBiometrics = false,
  returnHref = "/app",
}: {
  initialStep?: "create" | "confirm";
  userFirstName?: string;
  alreadyHasBiometrics?: boolean;
  returnHref?: string;
}) {
  const [step, setStep] = useState<PinSetupStep>(initialStep);
  const [firstPin, setFirstPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [saving, setSaving] = useState(false);

  // Optional real platform biometric activation after server PIN save
  const [biometricSupported, setBiometricSupported] = useState(false);
  const [enrollingBio, setEnrollingBio] = useState(false);
  const [bioError, setBioError] = useState<string | null>(null);

  const submittingRef = useRef(false);

  useEffect(() => {
    let mounted = true;
    void isPlatformBiometricSupported().then((supported) => {
      if (mounted) setBiometricSupported(supported);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const currentPin = step === "create" ? firstPin : confirmPin;

  const submitPinToServer = useCallback(
    async (created: string, confirmed: string) => {
      if (submittingRef.current) return;

      if (created !== confirmed) {
        setConfirmPin("");
        setShakeKey((k) => k + 1);
        setError("Os PINs não coincidem. Introduz novamente para confirmar.");
        return;
      }

      submittingRef.current = true;
      setSaving(true);
      setError(null);

      try {
        const res = await fetch("/api/auth/pin/setup", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pin: created,
            confirmPin: confirmed,
          }),
        });

        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          error?: string;
        } | null;

        // Immediately clear raw PIN buffers from component state
        setFirstPin("");
        setConfirmPin("");

        if (!res.ok || !data?.ok) {
          setStep("create");
          setShakeKey((k) => k + 1);
          setError(
            data?.error ||
              "Não foi possível guardar o PIN no servidor. Tenta novamente."
          );
          return;
        }

        if (biometricSupported && !alreadyHasBiometrics) {
          setStep("biometric");
          return;
        }

        setStep("done");
        window.location.assign(returnHref);
      } catch {
        setConfirmPin("");
        setShakeKey((k) => k + 1);
        setError("Erro de rede ao configurar o PIN. Tenta novamente.");
      } finally {
        submittingRef.current = false;
        setSaving(false);
      }
    },
    [alreadyHasBiometrics, biometricSupported, returnHref]
  );

  const handleContinueFromCreate = useCallback(() => {
    if (firstPin.length !== 4) {
      setError("Introduz 4 dígitos para continuar.");
      return;
    }
    setError(null);
    setConfirmPin("");
    setStep("confirm");
  }, [firstPin.length]);

  const handleDigit = useCallback(
    (digit: string) => {
      if (saving || (step !== "create" && step !== "confirm")) return;
      if (!/^\d$/.test(digit)) return;
      setError(null);

      if (step === "create") {
        setFirstPin((prev) => (prev.length >= 4 ? prev : prev + digit));
      } else {
        setConfirmPin((prev) => {
          if (prev.length >= 4) return prev;
          const next = prev + digit;
          if (next.length === 4) {
            void submitPinToServer(firstPin, next);
          }
          return next;
        });
      }
    },
    [firstPin, saving, step, submitPinToServer]
  );

  const handleDelete = useCallback(() => {
    if (saving) return;
    setError(null);
    if (step === "create") {
      setFirstPin((prev) => prev.slice(0, -1));
    } else if (step === "confirm") {
      setConfirmPin((prev) => prev.slice(0, -1));
    }
  }, [saving, step]);

  // Keyboard support (0-9, Backspace, Enter)
  useEffect(() => {
    if (step !== "create" && step !== "confirm") return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleDelete();
      } else if (e.key === "Enter" && step === "create" && firstPin.length === 4) {
        e.preventDefault();
        handleContinueFromCreate();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    firstPin.length,
    handleContinueFromCreate,
    handleDelete,
    handleDigit,
    step,
  ]);

  async function handleEnableBiometrics() {
    if (enrollingBio) return;
    setEnrollingBio(true);
    setBioError(null);
    const result = await registerPlatformBiometricCredential(
      "Biometria do dispositivo"
    );
    setEnrollingBio(false);
    if (!result.ok) {
      setBioError(result.error);
      return;
    }
    setStep("done");
    window.location.assign(returnHref);
  }

  /* ==========================================================================
   * STEP C — OPTIONAL REAL PLATFORM BIOMETRIC ENROLLMENT (ONLY WHEN SUPPORTED)
   * ======================================================================== */
  if (step === "biometric") {
    return (
      <div className="mx-auto w-full max-w-[420px]">
        <AuthCardTransition className="space-y-6 text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[#ECF5EF] text-[#075B3C]">
            <ScanFace className="h-9 w-9" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#075B3C]">
              PIN configurado com sucesso
            </p>
            <h1 className="text-[1.6rem] font-bold tracking-[-0.025em] text-[#050807]">
              Ativar biometria neste dispositivo?
            </h1>
            <p className="text-sm leading-relaxed text-[#5B6660]">
              Utiliza Face ID ou Touch ID (WebAuthn) como alternativa rápida ao
              teu PIN de 4 dígitos. Os dados biométricos permanecem apenas no
              teu dispositivo.
            </p>
          </div>

          {bioError && (
            <div className="text-left">
              <AuthFeedback
                tone="error"
                title="Não foi possível ativar"
                description={bioError}
              />
            </div>
          )}

          <div className="space-y-2.5 pt-1">
            <AuthButton
              type="button"
              loading={enrollingBio}
              onClick={handleEnableBiometrics}
            >
              Ativar Face ID / Touch ID
            </AuthButton>
            <Link
              href={returnHref}
              className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full border border-[#DCE2DF] bg-[#FFFFFF] px-6 text-sm font-semibold text-[#050807] transition-colors hover:bg-[#F5F7F6]"
            >
              Agora não — ir para a conta
            </Link>
          </div>
        </AuthCardTransition>
      </div>
    );
  }

  /* ==========================================================================
   * STEP DONE — CONFIRMED BY SERVER
   * ======================================================================== */
  if (step === "done") {
    return (
      <div className="mx-auto w-full max-w-[420px]">
        <AuthCardTransition className="space-y-5 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#ECF5EF] text-[#075B3C]">
            <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold text-[#050807]">
              PIN ativado com segurança
            </h1>
            <p className="text-sm text-[#5B6660]">
              A abrir a tua área autenticada WALK...
            </p>
          </div>
          <Link
            href={returnHref}
            className="inline-flex min-h-[50px] w-full items-center justify-center rounded-full bg-[#075B3C] px-6 text-sm font-semibold text-[#FFFFFF] hover:bg-[#087A4B]"
          >
            Continuar para a conta
          </Link>
        </AuthCardTransition>
      </div>
    );
  }

  /* ==========================================================================
   * PAGE A ("Crie o seu PIN de 4 dígitos") & PAGE B ("Confirme o seu PIN")
   * ======================================================================== */
  return (
    <div className="mx-auto w-full max-w-[420px]">
      <AuthCardTransition className="space-y-6">
        <div className="flex items-center justify-between">
          {step === "confirm" ? (
            <AuthBackButton
              onClick={() => {
                setStep("create");
                setConfirmPin("");
                setError(null);
              }}
              label="Voltar para escolher outro PIN"
            />
          ) : (
            <AuthBackButton href={returnHref} label="Voltar à conta" />
          )}

          <div
            aria-label={`Passo ${step === "create" ? 1 : 2} de 2`}
            className="flex items-center gap-1.5"
          >
            <span className="h-1.5 w-6 rounded-full bg-[#075B3C]" />
            <span
              className={`h-1.5 w-6 rounded-full transition-colors ${
                step === "confirm" ? "bg-[#075B3C]" : "bg-[#DCE2DF]"
              }`}
            />
          </div>
        </div>

        <div className="flex flex-col items-center space-y-3.5 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#ECF5EF] text-[#075B3C]">
            {step === "create" ? (
              <Lock className="h-7 w-7" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-7 w-7" aria-hidden="true" />
            )}
          </div>

          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#075B3C]">
              {userFirstName} · Acesso rápido seguro
            </p>
            <h1 className="text-[1.6rem] font-bold tracking-[-0.025em] text-[#050807]">
              {step === "create"
                ? "Crie o seu PIN de 4 dígitos"
                : "Confirme o seu PIN"}
            </h1>
            <p className="text-sm text-[#5B6660]">
              {step === "create"
                ? "Usa este código para desbloquear rapidamente a WALK neste dispositivo."
                : "Introduz novamente os 4 dígitos para confirmar."}
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <PinDotsIndicator
            filledCount={currentPin.length}
            hasError={Boolean(error)}
            shakeKey={shakeKey}
            isComplete={currentPin.length === 4 && !error}
            label={
              step === "create"
                ? "Novo PIN de 4 dígitos"
                : "Confirmação do PIN de 4 dígitos"
            }
          />

          {error && (
            <AuthFeedback
              tone="error"
              title="Verifica o PIN"
              description={error}
            />
          )}
        </div>

        <PinKeypad
          onDigit={handleDigit}
          onDelete={handleDelete}
          biometricAvailable={false}
          disabled={saving}
        />

        {step === "create" ? (
          <div className="pt-1">
            <AuthButton
              type="button"
              disabled={firstPin.length !== 4}
              onClick={handleContinueFromCreate}
            >
              Continuar
            </AuthButton>
          </div>
        ) : (
          <div className="pt-1">
            <AuthButton
              type="button"
              loading={saving}
              disabled={confirmPin.length !== 4 || saving}
              onClick={() => void submitPinToServer(firstPin, confirmPin)}
            >
              {saving ? "A guardar PIN com segurança..." : "Confirmar PIN"}
            </AuthButton>
          </div>
        )}
      </AuthCardTransition>
    </div>
  );
}
