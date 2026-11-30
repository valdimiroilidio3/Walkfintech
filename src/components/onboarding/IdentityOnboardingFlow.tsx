"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileText,
  Home,
  Lock,
  Mail,
  ShieldCheck,
  UserCheck,
  XCircle,
} from "lucide-react";
import {
  AuthButton,
  AuthFeedback,
  AuthField,
  AuthSelect,
} from "@/components/auth/AuthPrimitives";
import { CurrencyBadge } from "@/components/brand/CurrencyBadge";
import { WalkLogo } from "@/components/brand/WalkLogo";
import { installIframeAuthFetchPatch } from "@/lib/client-auth";
import {
  CURRENCY_META,
  SUPPORTED_CURRENCIES,
  type CurrencyCode,
  type KycCountryRequirements,
  type KycDocumentRecord,
  type KycIdDocumentType,
  type KycProfileRecord,
  type KycProviderConfigStatus,
  type KycStatus,
  type UserProfile,
} from "@/lib/types";
import { DocumentUploadPanel } from "./DocumentUploadPanel";
import { SelfieCapturePanel } from "./SelfieCapturePanel";

export type OnboardingStepId =
  | "intro"
  | "personal_info"
  | "identity_document"
  | "selfie"
  | "proof_of_address"
  | "review";

export interface InitialOnboardingData {
  user: UserProfile;
  kycProfile: KycProfileRecord;
  documents: KycDocumentRecord[];
  requirements: KycCountryRequirements;
  providerStatus: KycProviderConfigStatus;
  recommendedStep:
    | "verify_email"
    | OnboardingStepId;
}

const COUNTRY_OPTIONS = [
  "Portugal",
  "Moçambique",
  "Angola",
  "Cabo Verde",
  "Brasil",
  "Espanha",
  "França",
  "Reino Unido",
  "Alemanha",
  "Suíça",
  "Estados Unidos",
  "Outro",
].map((c) => ({ value: c, label: c }));

const KYC_STATUS_UI: Record<
  KycStatus,
  {
    label: string;
    description: string;
    toneClass: string;
    icon: "neutral" | "progress" | "pending" | "verified" | "correction" | "rejected";
  }
> = {
  not_started: {
    label: "Não iniciado",
    description: "Inicia o processo preenchendo os teus dados pessoais e documento.",
    toneClass: "border-white/15 bg-white/[0.04] text-[#A7B0AA]",
    icon: "neutral",
  },
  in_progress: {
    label: "Em curso",
    description:
      "Os teus dados foram guardados no servidor. Submete o processo quando tudo estiver pronto.",
    toneClass: "border-[#21F58A]/30 bg-[#003328]/55 text-[#21F58A]",
    icon: "progress",
  },
  pending_review: {
    label: "A aguardar análise",
    description:
      "O pedido foi submetido ao fornecedor de verificação e aguarda confirmação oficial.",
    toneClass: "border-[#F59E0B]/40 bg-[#451A03]/45 text-[#FCD34D]",
    icon: "pending",
  },
  verified: {
    label: "Verificado",
    description: "A tua identidade foi confirmada com sucesso por fonte autorizada.",
    toneClass: "border-[#21F58A]/45 bg-[#008542]/25 text-[#21F58A]",
    icon: "verified",
  },
  requires_correction: {
    label: "Requer correção",
    description:
      "Precisamos de uma pequena correção nos dados ou documento indicado abaixo.",
    toneClass: "border-[#F59E0B]/50 bg-[#78350F]/35 text-[#FDE68A]",
    icon: "correction",
  },
  rejected: {
    label: "Rejeitado",
    description:
      "Não foi possível concluir a validação de identidade com os elementos submetidos.",
    toneClass: "border-[#F87171]/45 bg-[#7F1D1D]/35 text-[#FCA5A5]",
    icon: "rejected",
  },
};

function StatusBadgeIcon({
  icon,
}: {
  icon: (typeof KYC_STATUS_UI)[KycStatus]["icon"];
}) {
  switch (icon) {
    case "verified":
      return <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case "pending":
      return <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case "correction":
      return <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case "rejected":
      return <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case "progress":
      return <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />;
    default:
      return <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />;
  }
}

function getPostalMetaForCountry(country: string): {
  label: string;
  placeholder: string;
  hint: string;
} {
  if (country === "Portugal") {
    return {
      label: "Código postal",
      placeholder: "1000-001",
      hint: "Formato português: 0000-000.",
    };
  }
  if (country === "Reino Unido") {
    return {
      label: "Postcode",
      placeholder: "SW1A 1AA",
      hint: "Código postal britânico.",
    };
  }
  if (country === "Estados Unidos") {
    return {
      label: "ZIP Code",
      placeholder: "10001",
      hint: "Código ZIP de 5 dígitos.",
    };
  }
  if (country === "Brasil") {
    return {
      label: "CEP",
      placeholder: "01001-000",
      hint: "Código de Endereçamento Postal (8 dígitos).",
    };
  }
  return {
    label: "Código postal / Zona",
    placeholder: "1100",
    hint: "Código postal da morada de residência.",
  };
}

export function IdentityOnboardingFlow({
  initialData,
}: {
  initialData?: InitialOnboardingData | null;
}) {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();

  const [loading, setLoading] = useState(!initialData);
  const [user, setUser] = useState<UserProfile | null>(initialData?.user ?? null);
  const [kycProfile, setKycProfile] = useState<KycProfileRecord | null>(
    initialData?.kycProfile ?? null
  );
  const [documents, setDocuments] = useState<KycDocumentRecord[]>(
    initialData?.documents ?? []
  );
  const [requirements, setRequirements] = useState<KycCountryRequirements | null>(
    initialData?.requirements ?? null
  );
  const [providerStatus, setProviderStatus] =
    useState<KycProviderConfigStatus | null>(initialData?.providerStatus ?? null);

  const [activeStep, setActiveStep] = useState<OnboardingStepId>(
    initialData?.recommendedStep && initialData.recommendedStep !== "verify_email"
      ? initialData.recommendedStep
      : "intro"
  );

  // Personal info fields (NEVER pre-filled by assumption — strictly hydrated from persisted server values)
  const [legalFullName, setLegalFullName] = useState(
    initialData?.kycProfile.legalFullName ?? ""
  );
  const [dateOfBirth, setDateOfBirth] = useState(
    initialData?.kycProfile.dateOfBirth ?? ""
  );
  const [residenceCountry, setResidenceCountry] = useState(
    initialData?.kycProfile.residenceCountry ??
      initialData?.user.country ??
      "Portugal"
  );
  const [nationality, setNationality] = useState(
    initialData?.kycProfile.nationality ?? ""
  );
  const [addressLine1, setAddressLine1] = useState(
    initialData?.kycProfile.addressLine1 ?? ""
  );
  const [addressLine2, setAddressLine2] = useState(
    initialData?.kycProfile.addressLine2 ?? ""
  );
  const [postalCode, setPostalCode] = useState(
    initialData?.kycProfile.postalCode ?? ""
  );
  const [city, setCity] = useState(initialData?.kycProfile.city ?? "");
  const [addressCountry, setAddressCountry] = useState(
    initialData?.kycProfile.addressCountry ??
      initialData?.kycProfile.residenceCountry ??
      initialData?.user.country ??
      "Portugal"
  );
  const [selectedDocType, setSelectedDocType] = useState<KycIdDocumentType>(
    initialData?.kycProfile.selectedDocumentType ??
      initialData?.requirements.acceptedDocumentTypes[0]?.type ??
      "national_id"
  );

  // WALK account currency & completion preferences
  const [displayCurrency, setDisplayCurrency] = useState<CurrencyCode>(
    initialData?.user.displayCurrency ?? "EUR"
  );
  const [seedDemoFunds, setSeedDemoFunds] = useState(false);

  // UI feedback states
  const [savingPersonalInfo, setSavingPersonalInfo] = useState(false);
  const [submittingKyc, setSubmittingKyc] = useState(false);
  const [finishingOnboarding, setFinishingOnboarding] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [globalSuccess, setGlobalSuccess] = useState<string | null>(null);
  const submitKeyRef = useRef<string>("");

  function hydrateFromPayload(data: InitialOnboardingData) {
    setUser(data.user);
    setKycProfile(data.kycProfile);
    setDocuments(data.documents);
    setRequirements(data.requirements);
    setProviderStatus(data.providerStatus);
    setLegalFullName(data.kycProfile.legalFullName ?? "");
    setDateOfBirth(data.kycProfile.dateOfBirth ?? "");
    setResidenceCountry(
      data.kycProfile.residenceCountry ?? data.user.country ?? "Portugal"
    );
    setNationality(data.kycProfile.nationality ?? "");
    setAddressLine1(data.kycProfile.addressLine1 ?? "");
    setAddressLine2(data.kycProfile.addressLine2 ?? "");
    setPostalCode(data.kycProfile.postalCode ?? "");
    setCity(data.kycProfile.city ?? "");
    setAddressCountry(
      data.kycProfile.addressCountry ??
        data.kycProfile.residenceCountry ??
        data.user.country ??
        "Portugal"
    );
    setSelectedDocType(
      data.kycProfile.selectedDocumentType ??
        data.requirements.acceptedDocumentTypes[0]?.type ??
        "national_id"
    );
    setDisplayCurrency(data.user.displayCurrency ?? "EUR");
    if (data.recommendedStep !== "verify_email") {
      setActiveStep(data.recommendedStep);
    }
  }

  useEffect(() => {
    installIframeAuthFetchPatch();
    if (initialData) return;

    let active = true;
    fetch("/api/kyc/status", { credentials: "include", cache: "no-store" })
      .then(async (res) => {
        if (!active) return;
        if (res.status === 401) {
          router.replace("/entrar?expired=1&next=/onboarding");
          return;
        }
        const data = (await res.json()) as InitialOnboardingData & {
          error?: string;
        };
        if (!res.ok || !data.user) {
          setGlobalError(
            data.error || "Não foi possível carregar o progresso do onboarding."
          );
          return;
        }
        hydrateFromPayload(data);
      })
      .catch(() => {
        if (active) {
          setGlobalError("Erro de rede ao carregar estado de verificação.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [initialData, router]);

  // Dynamic step list — ONLY includes steps required for this country / configuration
  const steps = useMemo(() => {
    const list: Array<{
      id: OnboardingStepId;
      label: string;
      shortLabel: string;
    }> = [
      { id: "intro", label: "Introdução", shortLabel: "Início" },
      { id: "personal_info", label: "Informações pessoais", shortLabel: "Dados" },
      {
        id: "identity_document",
        label: "Documento de identificação",
        shortLabel: "Documento",
      },
    ];

    if (requirements?.requiresSelfie) {
      list.push({
        id: "selfie",
        label: "Verificação facial",
        shortLabel: "Selfie",
      });
    }

    if (requirements?.requiresProofOfAddress) {
      list.push({
        id: "proof_of_address",
        label: "Comprovativo de morada",
        shortLabel: "Morada",
      });
    }

    list.push({
      id: "review",
      label: "Revisão e resultado",
      shortLabel: "Revisão",
    });

    return list;
  }, [requirements?.requiresProofOfAddress, requirements?.requiresSelfie]);

  const currentStepIndex = Math.max(
    0,
    steps.findIndex((s) => s.id === activeStep)
  );
  const progressPercent = Math.round(
    ((currentStepIndex + 1) / Math.max(1, steps.length)) * 100
  );

  const identityDoc =
    documents.find((d) => d.kind === "identity_document") ?? null;
  const selfieDoc = documents.find((d) => d.kind === "selfie") ?? null;
  const addressProofDoc =
    documents.find((d) => d.kind === "proof_of_address") ?? null;

  const postalMeta = getPostalMetaForCountry(addressCountry);

  function goToNextStep() {
    const next = steps[currentStepIndex + 1];
    if (next) {
      setGlobalError(null);
      setGlobalSuccess(null);
      setActiveStep(next.id);
    }
  }

  function goToPreviousStep() {
    const prev = steps[currentStepIndex - 1];
    if (prev) {
      setGlobalError(null);
      setGlobalSuccess(null);
      setActiveStep(prev.id);
    }
  }

  async function handleSavePersonalInfo(e: FormEvent) {
    e.preventDefault();
    if (savingPersonalInfo) return;

    const errs: Record<string, string> = {};
    const cleanName = legalFullName.trim().replace(/\s+/g, " ");
    if (cleanName.length < 3 || !cleanName.includes(" ")) {
      errs.legalFullName = "Introduz o teu nome legal completo (nome próprio e apelido).";
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) {
      errs.dateOfBirth = "Indica uma data de nascimento válida.";
    }
    if (addressLine1.trim().length < 4) {
      errs.addressLine1 = "Introduz a morada completa de residência.";
    }
    if (addressCountry === "Portugal" && !/^\d{4}-\d{3}$/.test(postalCode.trim())) {
      errs.postalCode = "Utiliza o formato português 0000-000 (ex. 1000-001).";
    } else if (postalCode.trim().length < 3) {
      errs.postalCode = "Introduz um código postal válido.";
    }
    if (city.trim().length < 2) {
      errs.city = "Indica a cidade ou localidade.";
    }

    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSavingPersonalInfo(true);
    setGlobalError(null);
    setGlobalSuccess(null);

    try {
      const res = await fetch("/api/kyc/personal-info", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          legalFullName: cleanName,
          dateOfBirth,
          residenceCountry,
          nationality: nationality.trim() || null,
          addressLine1: addressLine1.trim(),
          addressLine2: addressLine2.trim() || null,
          postalCode: postalCode.trim(),
          city: city.trim(),
          addressCountry,
        }),
      });
      const data = (await res.json()) as InitialOnboardingData & {
        error?: string;
      };
      if (!res.ok || !data.kycProfile) {
        setGlobalError(
          data.error || "Verifica os dados pessoais introduzidos."
        );
        return;
      }

      setUser(data.user);
      setKycProfile(data.kycProfile);
      setRequirements(data.requirements);
      setProviderStatus(data.providerStatus);
      // Ensure selected doc type stays valid for the newly selected country
      if (
        !data.requirements.acceptedDocumentTypes.some(
          (d) => d.type === selectedDocType
        )
      ) {
        setSelectedDocType(
          data.requirements.acceptedDocumentTypes[0]?.type ?? "passport"
        );
      }

      setActiveStep("identity_document");
    } catch {
      setGlobalError("Falha de rede ao guardar os teus dados pessoais.");
    } finally {
      setSavingPersonalInfo(false);
    }
  }

  async function handleSubmitKycForReview() {
    if (submittingKyc) return;
    setSubmittingKyc(true);
    setGlobalError(null);
    setGlobalSuccess(null);

    if (!submitKeyRef.current) {
      submitKeyRef.current = `kyc-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    }

    try {
      const res = await fetch("/api/kyc/submit", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": submitKeyRef.current,
        },
      });
      const data = (await res.json()) as {
        kycProfile?: KycProfileRecord;
        message?: string;
        error?: string;
      };

      if (!res.ok || !data.kycProfile) {
        submitKeyRef.current = "";
        setGlobalError(
          data.error || "Não foi possível submeter o processo neste momento."
        );
        return;
      }

      setKycProfile(data.kycProfile);
      setGlobalSuccess(data.message || "Processo guardado com sucesso.");
      // Refresh documents statuses
      const refresh = await fetch("/api/kyc/status", {
        credentials: "include",
        cache: "no-store",
      });
      if (refresh.ok) {
        const refreshed = (await refresh.json()) as InitialOnboardingData;
        setDocuments(refreshed.documents);
        setKycProfile(refreshed.kycProfile);
        setUser(refreshed.user);
      }
    } catch {
      submitKeyRef.current = "";
      setGlobalError("Erro de rede ao submeter a verificação de identidade.");
    } finally {
      setSubmittingKyc(false);
    }
  }

  async function handleContinueToApp(
    destination: "/app" | "/configurar-pin" = "/app"
  ) {
    if (finishingOnboarding) return;
    setFinishingOnboarding(true);
    setGlobalError(null);

    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          step: 6,
          fullName: (legalFullName || user?.fullName || "").trim() || undefined,
          country: residenceCountry,
          displayCurrency,
          complete: true,
          seedDemoFunds,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setGlobalError(data.error || "Não foi possível abrir o dashboard.");
        return;
      }
      window.location.assign(destination);
    } catch {
      setGlobalError("Falha de rede ao concluir o onboarding.");
    } finally {
      setFinishingOnboarding(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-[#080B0A] text-[#FFFFFF] flex items-center justify-center p-6">
        <div className="w-full max-w-2xl space-y-4">
          <div className="h-8 w-36 rounded-xl bg-white/10 animate-pulse" />
          <div className="h-96 rounded-3xl bg-[#111713] border border-white/10 animate-pulse" />
        </div>
      </div>
    );
  }

  const kycStatus: KycStatus = kycProfile?.kycStatus ?? "not_started";
  const statusMeta = KYC_STATUS_UI[kycStatus];
  const emailVerified = Boolean(user?.emailVerified);
  const personalInfoComplete = Boolean(
    kycProfile?.legalFullName &&
      kycProfile?.dateOfBirth &&
      kycProfile?.addressLine1
  );
  const idDocUploaded = Boolean(identityDoc && identityDoc.status !== "rejected");
  const canSubmitKyc =
    emailVerified &&
    personalInfoComplete &&
    idDocUploaded &&
    (!requirements?.requiresProofOfAddress ||
      Boolean(addressProofDoc && addressProofDoc.status !== "rejected")) &&
    kycStatus !== "verified";

  return (
    <div className="min-h-[100dvh] bg-[#080B0A] text-[#FFFFFF] flex flex-col overflow-x-clip">
      {/* Subtle top header */}
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#080B0A]/85 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21F58A] rounded-xl"
          >
            <WalkLogo variant="light" size="sm" />
          </Link>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-[#111713] px-3 py-1 text-xs font-medium text-[#A7B0AA]">
              <Lock className="h-3.5 w-3.5 text-[#21F58A]" aria-hidden="true" />
              Identidade &amp; Onboarding
            </span>
            <span className="text-xs font-semibold text-[#21F58A] tabular-nums">
              {currentStepIndex + 1}/{steps.length}
            </span>
          </div>
        </div>

        {/* Mobile compact progress bar */}
        <div className="lg:hidden h-1 w-full bg-white/10">
          <div
            className="h-full bg-[#21F58A] transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </header>

      <main
        id="main-content"
        className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-6 sm:py-10"
      >
        {/* Email Unverified Gate — ensures Step 2 completes cleanly before personal data / KYC */}
        {user && !emailVerified && (
          <div
            role="region"
            aria-label="Confirmação de e-mail pendente"
            className="mb-6 rounded-2xl border border-[#21F58A]/35 bg-[#003328]/55 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-xl bg-[#111713] border border-[#21F58A]/30 text-[#21F58A] flex items-center justify-center shrink-0">
                <Mail className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-[#FFFFFF]">
                  Confirma primeiro o teu endereço de e-mail
                </p>
                <p className="text-xs text-[#A7B0AA] leading-relaxed">
                  Por segurança, valida o código de 6 dígitos enviado para{" "}
                  <strong className="text-white">{user.email}</strong> antes de
                  submeter informações pessoais e documentos.
                </p>
              </div>
            </div>
            <Link
              href="/verificar-email"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-full bg-[#008542] px-5 text-xs sm:text-sm font-semibold text-[#FFFFFF] hover:bg-[#00994C] transition-colors"
            >
              Confirmar e-mail (OTP)
            </Link>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Desktop Brand & Vertical Progress Panel */}
          <aside className="hidden lg:flex lg:col-span-4 flex-col gap-6 sticky top-24">
            <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#111713] p-6 space-y-6">
              {/* Abstract subtle WALK emerald geometry */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-12 -right-12 h-40 w-40 rounded-full border border-[#21F58A]/20 bg-[#003328]/45"
              />
              <div className="relative space-y-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#21F58A]/25 bg-[#003328]/70 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#21F58A]">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  WALK Identity 2.0
                </span>
                <h2 className="text-xl font-extrabold tracking-tight text-[#FFFFFF]">
                  Proteção em cada etapa.
                </h2>
                <p className="text-xs text-[#A7B0AA] leading-relaxed">
                  O teu progresso é guardado no servidor. Podes pausar e retomar
                  a qualquer momento sem perder os dados submetidos.
                </p>
              </div>

              {/* Vertical Progress Stepper */}
              <nav aria-label="Etapas de verificação de identidade">
                <ol className="space-y-2.5">
                  {steps.map((stepItem, idx) => {
                    const isCurrent = stepItem.id === activeStep;
                    const isDone =
                      (stepItem.id === "intro" && currentStepIndex > 0) ||
                      (stepItem.id === "personal_info" && personalInfoComplete) ||
                      (stepItem.id === "identity_document" && idDocUploaded) ||
                      (stepItem.id === "selfie" && Boolean(selfieDoc)) ||
                      (stepItem.id === "proof_of_address" &&
                        Boolean(addressProofDoc)) ||
                      (stepItem.id === "review" && kycStatus === "verified");

                    return (
                      <li key={stepItem.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setGlobalError(null);
                            setGlobalSuccess(null);
                            setActiveStep(stepItem.id);
                          }}
                          className={`w-full flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21F58A] ${
                            isCurrent
                              ? "bg-[#003328]/80 border border-[#21F58A]/45 text-[#FFFFFF]"
                              : "border border-transparent hover:bg-white/[0.04] text-[#A7B0AA]"
                          }`}
                        >
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                              isDone
                                ? "bg-[#008542] text-[#FFFFFF]"
                                : isCurrent
                                  ? "border border-[#21F58A] text-[#21F58A]"
                                  : "border border-white/20 text-[#A7B0AA]"
                            }`}
                          >
                            {isDone ? (
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              idx + 1
                            )}
                          </span>
                          <span className="text-xs font-semibold truncate">
                            {stepItem.label}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </nav>

              <div className="border-t border-white/10 pt-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#A7B0AA]">Estado atual</span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.toneClass}`}
                  >
                    <StatusBadgeIcon icon={statusMeta.icon} />
                    {statusMeta.label}
                  </span>
                </div>
                <p className="text-[11px] text-[#A7B0AA] leading-relaxed">
                  Tratamento de dados conforme RGPD. Consulta a nossa{" "}
                  <Link
                    href="/legal/privacidade"
                    className="text-[#21F58A] underline underline-offset-4"
                  >
                    Política de Privacidade
                  </Link>
                  .
                </p>
              </div>
            </div>
          </aside>

          {/* Main Focused Step Surface */}
          <section className="lg:col-span-8 w-full max-w-2xl mx-auto">
            <div className="rounded-3xl border border-white/12 bg-[#111713] p-5 sm:p-8 shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
              {globalError && (
                <div className="mb-5">
                  <AuthFeedback
                    tone="error"
                    title="Verifica antes de continuar"
                    description={globalError}
                  />
                </div>
              )}

              {globalSuccess && !globalError && (
                <div className="mb-5">
                  <AuthFeedback tone="success" title={globalSuccess} />
                </div>
              )}

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeStep}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                >
                  {/* ==========================================================
                   * ETAPA 3 — INTRODUÇÃO À VERIFICAÇÃO DE IDENTIDADE
                   * ======================================================== */}
                  {activeStep === "intro" && (
                    <div className="space-y-6">
                      <div className="space-y-2.5">
                        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#21F58A]">
                          Verificação de identidade
                        </p>
                        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#FFFFFF]">
                          Vamos confirmar a tua identidade.
                        </h1>
                        <p className="text-sm sm:text-base text-[#A7B0AA] leading-relaxed">
                          Precisamos de validar algumas informações para ajudar a
                          proteger a tua conta e disponibilizar as funcionalidades
                          elegíveis.
                        </p>
                      </div>

                      {/* Dynamic Progress Checklist */}
                      <div className="rounded-2xl border border-white/10 bg-[#080B0A]/75 p-4 sm:p-5 space-y-3.5">
                        <p className="text-xs font-semibold uppercase tracking-wider text-[#A7B0AA]">
                          Passos aplicáveis ao teu perfil (
                          {requirements?.country ?? residenceCountry})
                        </p>
                        <ol className="space-y-3">
                          <li className="flex items-start gap-3">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#003328] text-[#21F58A] text-xs font-bold">
                              1
                            </span>
                            <div>
                              <p className="text-sm font-semibold text-[#FFFFFF]">
                                Informações pessoais
                              </p>
                              <p className="text-xs text-[#A7B0AA]">
                                Nome legal completo, data de nascimento,
                                nacionalidade e morada de residência.
                              </p>
                            </div>
                          </li>
                          <li className="flex items-start gap-3">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#003328] text-[#21F58A] text-xs font-bold">
                              2
                            </span>
                            <div>
                              <p className="text-sm font-semibold text-[#FFFFFF]">
                                Documento de identificação
                              </p>
                              <p className="text-xs text-[#A7B0AA]">
                                Envio encriptado de documento oficial válido
                                aceite no teu país.
                              </p>
                            </div>
                          </li>
                          <li className="flex items-start gap-3">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#003328] text-[#21F58A] text-xs font-bold">
                              3
                            </span>
                            <div>
                              <p className="text-sm font-semibold text-[#FFFFFF]">
                                Verificação facial{" "}
                                {!requirements?.requiresSelfie && (
                                  <span className="ml-1.5 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-[#A7B0AA]">
                                    Não exigida neste ambiente
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-[#A7B0AA]">
                                {requirements?.biometricsLegalNotice}
                              </p>
                            </div>
                          </li>
                          {requirements?.requiresProofOfAddress && (
                            <li className="flex items-start gap-3">
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#003328] text-[#21F58A] text-xs font-bold">
                                4
                              </span>
                              <div>
                                <p className="text-sm font-semibold text-[#FFFFFF]">
                                  Comprovativo de morada
                                </p>
                                <p className="text-xs text-[#A7B0AA]">
                                  Documento recente comprovativo da tua morada de
                                  residência.
                                </p>
                              </div>
                            </li>
                          )}
                          <li className="flex items-start gap-3">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#003328] text-[#21F58A] text-xs font-bold">
                              {requirements?.requiresProofOfAddress ? "5" : "4"}
                            </span>
                            <div>
                              <p className="text-sm font-semibold text-[#FFFFFF]">
                                Revisão e resultado
                              </p>
                              <p className="text-xs text-[#A7B0AA]">
                                Confirma o resumo e acompanha o estado oficial da
                                tua verificação.
                              </p>
                            </div>
                          </li>
                        </ol>
                      </div>

                      <div className="rounded-2xl border border-white/10 bg-white/[0.025] px-4 py-3.5 text-xs text-[#A7B0AA] leading-relaxed space-y-1">
                        <p className="font-semibold text-[#FFFFFF]">
                          Finalidade e proteção de dados (RGPD)
                        </p>
                        <p>
                          Recolhemos apenas o estritamente necessário para
                          prevenção de fraude, conformidade e segurança da conta.
                          Os ficheiros são guardados em armazenamento privado
                          encriptado e nunca são expostos publicamente.{" "}
                          <Link
                            href="/legal/privacidade"
                            className="font-semibold text-[#21F58A] underline underline-offset-4"
                          >
                            Ler Política de Privacidade
                          </Link>
                          .
                        </p>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-3 pt-1">
                        <AuthButton
                          type="button"
                          disabled={!emailVerified}
                          onClick={goToNextStep}
                        >
                          {emailVerified
                            ? "Começar verificação"
                            : "Confirma primeiro o e-mail"}
                        </AuthButton>
                      </div>
                    </div>
                  )}

                  {/* ==========================================================
                   * ETAPA 4 — INFORMAÇÕES PESSOAIS
                   * ======================================================== */}
                  {activeStep === "personal_info" && (
                    <form
                      onSubmit={handleSavePersonalInfo}
                      noValidate
                      className="space-y-5"
                    >
                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#21F58A]">
                          Informações pessoais
                        </p>
                        <h1 className="text-2xl font-extrabold text-[#FFFFFF]">
                          Dados do titular
                        </h1>
                        <p className="text-sm text-[#A7B0AA]">
                          Introduz os dados exatamente como constam no teu
                          documento oficial.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="sm:col-span-2">
                          <AuthField
                            id="kyc-legal-name"
                            label="Nome legal completo"
                            required
                            autoComplete="name"
                            value={legalFullName}
                            onChange={(e) => {
                              setLegalFullName(e.target.value);
                              setFieldErrors((p) => ({ ...p, legalFullName: "" }));
                            }}
                            error={fieldErrors.legalFullName || null}
                            placeholder="Como consta no documento oficial"
                          />
                        </div>

                        <AuthField
                          id="kyc-dob"
                          label="Data de nascimento"
                          type="date"
                          required
                          autoComplete="bday"
                          value={dateOfBirth}
                          onChange={(e) => {
                            setDateOfBirth(e.target.value);
                            setFieldErrors((p) => ({ ...p, dateOfBirth: "" }));
                          }}
                          error={fieldErrors.dateOfBirth || null}
                        />

                        <AuthSelect
                          id="kyc-residence-country"
                          label="País de residência"
                          value={residenceCountry}
                          onChange={(e) => {
                            setResidenceCountry(e.target.value);
                            setAddressCountry(e.target.value);
                          }}
                        >
                          {COUNTRY_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </AuthSelect>

                        <div className="sm:col-span-2">
                          <AuthField
                            id="kyc-nationality"
                            label="Nacionalidade"
                            value={nationality}
                            onChange={(e) => setNationality(e.target.value)}
                            placeholder="Ex. Portuguesa, Moçambicana, Brasileira"
                            hint="Necessária para validação de conformidade internacional."
                          />
                        </div>
                      </div>

                      {/* Address Section — collected explicitly & separately from proof document */}
                      <div className="border-t border-white/10 pt-5 space-y-4">
                        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#A7B0AA]">
                          <Home className="h-4 w-4 text-[#21F58A]" aria-hidden="true" />
                          <span>Morada de residência</span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="sm:col-span-2">
                            <AuthField
                              id="kyc-address-1"
                              label="Morada (rua, número, andar)"
                              required
                              autoComplete="street-address"
                              value={addressLine1}
                              onChange={(e) => {
                                setAddressLine1(e.target.value);
                                setFieldErrors((p) => ({ ...p, addressLine1: "" }));
                              }}
                              error={fieldErrors.addressLine1 || null}
                              placeholder="Av. da Liberdade, 120, 3.º Esq."
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <AuthField
                              id="kyc-address-2"
                              label="Complemento (opcional)"
                              value={addressLine2}
                              onChange={(e) => setAddressLine2(e.target.value)}
                              placeholder="Bloco, apartamento ou referência"
                            />
                          </div>

                          <AuthField
                            id="kyc-postal-code"
                            label={postalMeta.label}
                            required
                            autoComplete="postal-code"
                            value={postalCode}
                            onChange={(e) => {
                              setPostalCode(e.target.value);
                              setFieldErrors((p) => ({ ...p, postalCode: "" }));
                            }}
                            error={fieldErrors.postalCode || null}
                            placeholder={postalMeta.placeholder}
                            hint={postalMeta.hint}
                          />

                          <AuthField
                            id="kyc-city"
                            label="Cidade"
                            required
                            autoComplete="address-level2"
                            value={city}
                            onChange={(e) => {
                              setCity(e.target.value);
                              setFieldErrors((p) => ({ ...p, city: "" }));
                            }}
                            error={fieldErrors.city || null}
                            placeholder="Lisboa"
                          />

                          <div className="sm:col-span-2">
                            <AuthSelect
                              id="kyc-address-country"
                              label="País da morada"
                              value={addressCountry}
                              onChange={(e) => setAddressCountry(e.target.value)}
                            >
                              {COUNTRY_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </AuthSelect>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col-reverse sm:flex-row gap-3 pt-2">
                        <AuthButton
                          type="button"
                          variant="secondary"
                          onClick={goToPreviousStep}
                        >
                          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                          Voltar
                        </AuthButton>
                        <AuthButton type="submit" loading={savingPersonalInfo}>
                          Guardar e continuar
                        </AuthButton>
                      </div>
                    </form>
                  )}

                  {/* ==========================================================
                   * ETAPA 5 — DOCUMENTO DE IDENTIFICAÇÃO
                   * ======================================================== */}
                  {activeStep === "identity_document" && requirements && (
                    <div className="space-y-6">
                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#21F58A]">
                          Documento de identificação
                        </p>
                        <h1 className="text-2xl font-extrabold text-[#FFFFFF]">
                          Envia o teu documento oficial
                        </h1>
                        <p className="text-sm text-[#A7B0AA]">
                          Certifica-te de que todos os cantos e dados estão
                          nítidos e legíveis.
                        </p>
                      </div>

                      <DocumentUploadPanel
                        kind="identity_document"
                        requirements={requirements}
                        existingDocument={identityDoc}
                        selectedDocumentType={selectedDocType}
                        onSelectDocumentType={setSelectedDocType}
                        providerConfigured={Boolean(providerStatus?.configured)}
                        onDocumentUpdated={(doc, updatedProfile) => {
                          setDocuments((prev) => {
                            const others = prev.filter(
                              (d) => d.kind !== "identity_document"
                            );
                            return doc ? [doc, ...others] : others;
                          });
                          if (updatedProfile) setKycProfile(updatedProfile);
                        }}
                      />

                      <div className="flex flex-col-reverse sm:flex-row gap-3 pt-2">
                        <AuthButton
                          type="button"
                          variant="secondary"
                          onClick={goToPreviousStep}
                        >
                          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                          Voltar
                        </AuthButton>
                        <AuthButton
                          type="button"
                          disabled={!idDocUploaded}
                          onClick={goToNextStep}
                        >
                          Continuar
                        </AuthButton>
                      </div>
                    </div>
                  )}

                  {/* ==========================================================
                   * ETAPA 6 — SELFIE E VERIFICAÇÃO FACIAL (CONDICIONAL)
                   * ======================================================== */}
                  {activeStep === "selfie" && requirements?.requiresSelfie && (
                    <div className="space-y-6">
                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#21F58A]">
                          Verificação facial
                        </p>
                        <h1 className="text-2xl font-extrabold text-[#FFFFFF]">
                          Confirmação visual do titular
                        </h1>
                        <p className="text-sm text-[#A7B0AA]">
                          Esta captura é solicitada apenas quando exigida pelo
                          processo de verificação configurado.
                        </p>
                      </div>

                      <SelfieCapturePanel
                        existingSelfie={selfieDoc}
                        onUploaded={(doc) => {
                          setDocuments((prev) => [
                            doc,
                            ...prev.filter((d) => d.kind !== "selfie"),
                          ]);
                        }}
                        onCancelLater={goToNextStep}
                      />

                      <div className="flex flex-col-reverse sm:flex-row gap-3 pt-2">
                        <AuthButton
                          type="button"
                          variant="secondary"
                          onClick={goToPreviousStep}
                        >
                          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                          Voltar
                        </AuthButton>
                        <AuthButton type="button" onClick={goToNextStep}>
                          Avançar para revisão
                        </AuthButton>
                      </div>
                    </div>
                  )}

                  {/* ==========================================================
                   * ETAPA 7 — COMPROVATIVO DE MORADA (CONDICIONAL)
                   * ======================================================== */}
                  {activeStep === "proof_of_address" &&
                    requirements?.requiresProofOfAddress && (
                      <div className="space-y-6">
                        <div className="space-y-1.5">
                          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#21F58A]">
                            Comprovativo de morada
                          </p>
                          <h1 className="text-2xl font-extrabold text-[#FFFFFF]">
                            Confirma a tua morada
                          </h1>
                          <p className="text-sm text-[#A7B0AA]">
                            Envia uma fatura de serviços essenciais, extrato
                            bancário ou documento oficial emitido nos últimos 90
                            dias com o teu nome e morada. A morada só é marcada
                            como verificada após confirmação oficial.
                          </p>
                        </div>

                        <DocumentUploadPanel
                          kind="proof_of_address"
                          requirements={requirements}
                          existingDocument={addressProofDoc}
                          selectedDocumentType={selectedDocType}
                          providerConfigured={Boolean(providerStatus?.configured)}
                          onDocumentUpdated={(doc, updatedProfile) => {
                            setDocuments((prev) => {
                              const others = prev.filter(
                                (d) => d.kind !== "proof_of_address"
                              );
                              return doc ? [doc, ...others] : others;
                            });
                            if (updatedProfile) setKycProfile(updatedProfile);
                          }}
                        />

                        <div className="flex flex-col-reverse sm:flex-row gap-3 pt-2">
                          <AuthButton
                            type="button"
                            variant="secondary"
                            onClick={goToPreviousStep}
                          >
                            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                            Voltar
                          </AuthButton>
                          <AuthButton
                            type="button"
                            disabled={
                              !addressProofDoc ||
                              addressProofDoc.status === "rejected"
                            }
                            onClick={goToNextStep}
                          >
                            Continuar para revisão
                          </AuthButton>
                        </div>
                      </div>
                    )}

                  {/* ==========================================================
                   * ETAPA 8 — REVISÃO E RESULTADO
                   * ======================================================== */}
                  {activeStep === "review" && (
                    <div className="space-y-6">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1.5">
                          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#21F58A]">
                            Revisão e resultado
                          </p>
                          <h1 className="text-2xl font-extrabold text-[#FFFFFF]">
                            Estado da tua verificação
                          </h1>
                          <p className="text-sm text-[#A7B0AA]">
                            {statusMeta.description}
                          </p>
                        </div>
                        <span
                          role="status"
                          className={`inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border px-3.5 py-1.5 text-xs font-bold ${statusMeta.toneClass}`}
                        >
                          <StatusBadgeIcon icon={statusMeta.icon} />
                          {statusMeta.label}
                        </span>
                      </div>

                      {/* Specific correction instructions if KYC requires correction */}
                      {kycStatus === "requires_correction" && (
                        <AuthFeedback
                          tone="warning"
                          title="Correção necessária para concluir"
                          description={
                            kycProfile?.correctionReason ||
                            "Revê os dados pessoais ou substitui o documento indicado para nova submissão."
                          }
                        >
                          <div className="flex flex-wrap gap-2 pt-2">
                            <AuthButton
                              type="button"
                              variant="secondary"
                              size="md"
                              fullWidth={false}
                              onClick={() => setActiveStep("personal_info")}
                            >
                              Rever dados pessoais
                            </AuthButton>
                            <AuthButton
                              type="button"
                              variant="secondary"
                              size="md"
                              fullWidth={false}
                              onClick={() => setActiveStep("identity_document")}
                            >
                              Substituir documento
                            </AuthButton>
                          </div>
                        </AuthFeedback>
                      )}

                      {kycStatus === "rejected" && (
                        <AuthFeedback
                          tone="error"
                          title="Verificação não aprovada"
                          description={
                            kycProfile?.correctionReason ||
                            "Não foi possível confirmar a identidade com os dados submetidos. Contacta o suporte WALK."
                          }
                        />
                      )}

                      {/* Complete Steps Summary */}
                      <div className="rounded-2xl border border-white/10 bg-[#080B0A]/75 divide-y divide-white/10">
                        <div className="p-4 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <Mail className="h-4 w-4 text-[#21F58A]" aria-hidden="true" />
                            <div>
                              <p className="text-sm font-semibold text-[#FFFFFF]">
                                Confirmação de e-mail
                              </p>
                              <p className="text-xs text-[#A7B0AA]">
                                {user?.email}
                              </p>
                            </div>
                          </div>
                          <span className="text-xs font-semibold text-[#21F58A]">
                            {emailVerified ? "Confirmado" : "Pendente"}
                          </span>
                        </div>

                        <div className="p-4 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <UserCheck className="h-4 w-4 text-[#21F58A]" aria-hidden="true" />
                            <div>
                              <p className="text-sm font-semibold text-[#FFFFFF]">
                                Informações pessoais
                              </p>
                              <p className="text-xs text-[#A7B0AA]">
                                {personalInfoComplete
                                  ? `${kycProfile?.legalFullName} · ${kycProfile?.city}, ${kycProfile?.residenceCountry}`
                                  : "Por preencher"}
                              </p>
                            </div>
                          </div>
                          {kycStatus !== "verified" && (
                            <button
                              type="button"
                              onClick={() => setActiveStep("personal_info")}
                              className="text-xs font-semibold text-[#21F58A] hover:underline underline-offset-4 cursor-pointer"
                            >
                              {personalInfoComplete ? "Editar" : "Preencher"}
                            </button>
                          )}
                        </div>

                        <div className="p-4 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <FileText className="h-4 w-4 text-[#21F58A]" aria-hidden="true" />
                            <div>
                              <p className="text-sm font-semibold text-[#FFFFFF]">
                                Documento de identificação
                              </p>
                              <p className="text-xs text-[#A7B0AA]">
                                {identityDoc
                                  ? identityDoc.originalFilename
                                  : "Nenhum documento enviado"}
                              </p>
                            </div>
                          </div>
                          {kycStatus !== "verified" && (
                            <button
                              type="button"
                              onClick={() => setActiveStep("identity_document")}
                              className="text-xs font-semibold text-[#21F58A] hover:underline underline-offset-4 cursor-pointer"
                            >
                              {identityDoc ? "Alterar" : "Enviar"}
                            </button>
                          )}
                        </div>

                        {requirements?.requiresSelfie && (
                          <div className="p-4 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <Camera className="h-4 w-4 text-[#21F58A]" aria-hidden="true" />
                              <div>
                                <p className="text-sm font-semibold text-[#FFFFFF]">
                                  Verificação facial
                                </p>
                                <p className="text-xs text-[#A7B0AA]">
                                  {selfieDoc ? "Captura recebida" : "Pendente"}
                                </p>
                              </div>
                            </div>
                            {kycStatus !== "verified" && (
                              <button
                                type="button"
                                onClick={() => setActiveStep("selfie")}
                                className="text-xs font-semibold text-[#21F58A] hover:underline underline-offset-4 cursor-pointer"
                              >
                                {selfieDoc ? "Repetir" : "Iniciar"}
                              </button>
                            )}
                          </div>
                        )}

                        {requirements?.requiresProofOfAddress && (
                          <div className="p-4 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <FileCheck2 className="h-4 w-4 text-[#21F58A]" aria-hidden="true" />
                              <div>
                                <p className="text-sm font-semibold text-[#FFFFFF]">
                                  Comprovativo de morada
                                </p>
                                <p className="text-xs text-[#A7B0AA]">
                                  {addressProofDoc
                                    ? addressProofDoc.originalFilename
                                    : "Pendente"}
                                </p>
                              </div>
                            </div>
                            {kycStatus !== "verified" && (
                              <button
                                type="button"
                                onClick={() => setActiveStep("proof_of_address")}
                                className="text-xs font-semibold text-[#21F58A] hover:underline underline-offset-4 cursor-pointer"
                              >
                                {addressProofDoc ? "Alterar" : "Enviar"}
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Submit KYC CTA */}
                      {kycStatus !== "verified" &&
                        kycStatus !== "pending_review" &&
                        kycStatus !== "rejected" && (
                          <AuthButton
                            type="button"
                            loading={submittingKyc}
                            disabled={!canSubmitKyc}
                            onClick={() => void handleSubmitKycForReview()}
                          >
                            {providerStatus?.configured
                              ? "Submeter verificação para análise"
                              : "Guardar dossiê encriptado (aguarda fornecedor KYC)"}
                          </AuthButton>
                        )}

                      {/* WALK Workspace Currency & App Access */}
                      <div className="border-t border-white/10 pt-5 space-y-4">
                        <div className="space-y-2">
                          <p className="text-xs font-semibold uppercase tracking-wider text-[#A7B0AA]">
                            Moeda principal na aplicação WALK
                          </p>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {SUPPORTED_CURRENCIES.map((code) => {
                              const active = displayCurrency === code;
                              return (
                                <button
                                  key={code}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() => setDisplayCurrency(code)}
                                  className={`rounded-xl border p-2.5 flex items-center gap-2 transition-all cursor-pointer ${
                                    active
                                      ? "border-[#21F58A]/70 bg-[#003328]/75 text-[#FFFFFF]"
                                      : "border-white/12 bg-[#080B0A]/65 text-[#A7B0AA] hover:border-white/25"
                                  }`}
                                >
                                  <CurrencyBadge currency={code} size="sm" />
                                  <span className="text-xs font-bold">
                                    {CURRENCY_META[code].code}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <label className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-[#080B0A]/60 p-3.5 text-xs text-[#A7B0AA] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={seedDemoFunds}
                            onChange={(e) => setSeedDemoFunds(e.target.checked)}
                            className="mt-0.5 h-4 w-4 rounded accent-[#008542]"
                          />
                          <span>
                            Creditar saldo sintético de demonstração inicial na
                            minha carteira {displayCurrency} (opcional; sem
                            efeito bancário real).
                          </span>
                        </label>

                        <div className="flex flex-col-reverse sm:flex-row gap-3">
                          <AuthButton
                            type="button"
                            variant="secondary"
                            onClick={goToPreviousStep}
                          >
                            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                            Voltar
                          </AuthButton>
                          <AuthButton
                            type="button"
                            variant={
                              kycStatus === "verified" ? "primary" : "secondary"
                            }
                            loading={finishingOnboarding}
                            disabled={!emailVerified || kycStatus === "rejected"}
                            onClick={() => void handleContinueToApp("/app")}
                          >
                            Continuar para a aplicação WALK
                          </AuthButton>
                          <AuthButton
                            type="button"
                            variant="secondary"
                            loading={finishingOnboarding}
                            disabled={!emailVerified || kycStatus === "rejected"}
                            onClick={() => void handleContinueToApp("/configurar-pin")}
                          >
                            Configurar PIN de 4 dígitos
                          </AuthButton>
                        </div>
                      </div>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
