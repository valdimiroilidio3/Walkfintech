"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  FileDown,
  Lock,
  Redo2,
  RefreshCw,
  RotateCcw,
  Save,
  Undo2,
  X,
} from "lucide-react";
import { useAppContext } from "@/components/app/AppContext";
import { WalkBrandMark } from "@/components/brand/WalkBrandMark";
import {
  AlertBanner,
  Button,
  Modal,
  Skeleton,
  StatusBadge,
} from "@/components/ui/primitives";
import {
  CARD_FORMAT_SPECS,
  CARD_FUNCTION_SPECS,
  CARD_NETWORK_SPECS,
  CARD_PLAN_CATALOG,
  calculateCardCustomizationUpdatePricing,
} from "@/lib/card-catalog";
import {
  areStudioDesignsEqual,
  buildFactoryDefaultStudioDesign,
  buildStudioDesignSummary,
  createStudioHistory,
  resolveInitialStudioDesign,
  resolveStudioStatusDisplay,
  studioHistoryReducer,
} from "@/lib/card-studio";
import { CARD_MATERIAL_META } from "@/lib/design-tokens";
import { formatMinorMoney } from "@/lib/money";
import { resolveCardCurrency } from "@/lib/wallet-helpers";
import type {
  AccountSummary,
  CardPaymentReceipt,
  CardRecord,
  CardStudioDesign,
} from "@/lib/types";
import {
  CardStudioStage,
  type StudioSelectedLayer,
} from "./CardStudioStage";
import {
  CardStudioToolPanel,
  type StudioToolTab,
} from "./CardStudioToolPanel";
import { CardDesignReviewModal } from "./CardDesignReviewModal";

export interface CardStudioWorkspaceProps {
  cardId: string;
  initialCard?: CardRecord | null;
  initialAccounts?: AccountSummary[];
}

type LoadErrorState = {
  status: number;
  message: string;
};

export function CardStudioWorkspace({
  cardId,
  initialCard = null,
  initialAccounts = [],
}: CardStudioWorkspaceProps) {
  const router = useRouter();
  const { notifyFinancialMutation, markSessionExpired } = useAppContext();

  const [card, setCard] = useState<CardRecord | null>(initialCard);
  const [accounts, setAccounts] = useState<AccountSummary[]>(initialAccounts);
  const [loading, setLoading] = useState(!initialCard);
  const [loadError, setLoadError] = useState<LoadErrorState | null>(null);
  const [restoredFromDraft, setRestoredFromDraft] = useState(
    Boolean(initialCard?.studioDraft)
  );
  const [appliedDesign, setAppliedDesign] = useState<CardStudioDesign | null>(
    () =>
      initialCard ? resolveInitialStudioDesign(initialCard).appliedDesign : null
  );

  const [history, dispatch] = useReducer(
    studioHistoryReducer,
    initialCard,
    (seedCard) => {
      if (seedCard) {
        const resolved = resolveInitialStudioDesign(seedCard);
        return createStudioHistory(resolved.design, resolved.design);
      }
      return createStudioHistory({
        version: 1,
        colorPreset: "classic_forest",
        pattern: "none",
        material: "polymer",
        planTier: "standard",
        network: "visa",
        cardFunction: "debit",
        textLayer: null,
        iconLayer: null,
        imageLayer: null,
      });
    }
  );

  const [activeTab, setActiveTab] = useState<StudioToolTab>("aparencia");
  const [selectedLayer, setSelectedLayer] = useState<StudioSelectedLayer>(null);
  const [paymentAccountId, setPaymentAccountId] = useState<string>(
    initialCard?.accountId ?? ""
  );

  const submittingRef = useRef(false);
  const [savingMode, setSavingMode] = useState<
    null | "save" | "draft" | "discard"
  >(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [inlineNotice, setInlineNotice] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>("");

  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);
  const [reviewModal, setReviewModal] = useState<{
    open: boolean;
    mode: "saved" | "draft";
    receipt: CardPaymentReceipt | null;
  }>({ open: false, mode: "saved", receipt: null });

  const design = history.present;
  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;
  const isDirty = card
    ? !areStudioDesignsEqual(design, history.lastSaved)
    : false;
  const isCancelled = card?.status === "cancelled";

  const announce = useCallback((msg: string) => {
    setLiveAnnouncement("");
    setTimeout(() => setLiveAnnouncement(msg), 20);
  }, []);

  const loadCard = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [cardRes, accRes] = await Promise.all([
        fetch(`/api/cards/${encodeURIComponent(cardId)}`, {
          credentials: "include",
          cache: "no-store",
        }),
        fetch("/api/accounts", {
          credentials: "include",
          cache: "no-store",
        }).catch(() => null),
      ]);

      if (cardRes.status === 401) {
        markSessionExpired();
      }

      const data = (await cardRes.json().catch(() => ({}))) as {
        card?: CardRecord;
        error?: string;
      };
      if (!cardRes.ok || !data.card) {
        setLoadError({
          status: cardRes.status,
          message:
            data.error ||
            (cardRes.status === 403
              ? "Não tens permissão para personalizar este cartão."
              : cardRes.status === 404
                ? "Cartão não encontrado na tua conta."
                : "Não foi possível carregar o cartão."),
        });
        setCard(null);
        return;
      }

      if (accRes && accRes.ok) {
        const accData = (await accRes.json().catch(() => ({}))) as {
          accounts?: AccountSummary[];
        };
        if (Array.isArray(accData.accounts)) {
          setAccounts(accData.accounts);
        }
      }

      const resolved = resolveInitialStudioDesign(data.card);
      setCard(data.card);
      setAppliedDesign(resolved.appliedDesign);
      setRestoredFromDraft(resolved.restoredFromDraft);
      setPaymentAccountId(data.card.accountId);
      dispatch({
        type: "INIT",
        design: resolved.design,
        savedBaseline: resolved.design,
      });
    } catch {
      setLoadError({
        status: 0,
        message: "Erro de rede ao carregar o cartão. Verifica a tua ligação e tenta novamente.",
      });
    } finally {
      setLoading(false);
    }
  }, [cardId, markSessionExpired]);

  useEffect(() => {
    if (!initialCard) {
      void loadCard();
    }
  }, [initialCard, loadCard]);

  // Warn user before browser tab reload / navigation with unsaved changes
  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  // Global keyboard shortcuts for Undo (Cmd/Ctrl+Z) & Redo (Cmd/Ctrl+Shift+Z / Ctrl+Y)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextField =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if (isTextField) return;

      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;

      if (e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        dispatch({ type: "UNDO" });
        announce("Última alteração desfeita.");
      } else if (
        (e.key.toLowerCase() === "z" && e.shiftKey) ||
        e.key.toLowerCase() === "y"
      ) {
        e.preventDefault();
        dispatch({ type: "REDO" });
        announce("Alteração refeita.");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [announce]);

  const activeCurrency = useMemo(
    () => (card ? resolveCardCurrency(card, accounts) : "EUR"),
    [card, accounts]
  );

  const pricing = useMemo(() => {
    if (!card) {
      return {
        planBaseFeeMinor: 0,
        customizationFeeMinor: 0,
        shippingFeeMinor: 0,
        totalFeeEurMinor: 0,
        items: [],
      };
    }
    return calculateCardCustomizationUpdatePricing({
      currentPlanTier: card.planTier ?? "standard",
      nextPlanTier: design.planTier,
      hadText: Boolean(card.customText && card.customText.trim().length > 0),
      hasText: Boolean(design.textLayer?.content.trim()),
      hadIcon: Boolean(card.customIcon),
      hasIcon: Boolean(design.iconLayer?.icon),
      hadImage: Boolean(
        card.customImageData && card.customImageData.trim().length > 0
      ),
      hasImage: Boolean(design.imageLayer?.imageData),
    });
  }, [card, design]);

  const summaryItems = useMemo(
    () => buildStudioDesignSummary(design),
    [design]
  );

  const statusDisplay = useMemo(
    () =>
      resolveStudioStatusDisplay({
        designStatus: card?.designStatus,
        hasDraft: Boolean(card?.studioDraft),
        isDirty,
      }),
    [card?.designStatus, card?.studioDraft, isDirty]
  );

  const handleSelectLayer = useCallback((layer: StudioSelectedLayer) => {
    setSelectedLayer(layer);
    if (layer === "text") setActiveTab("texto");
    if (layer === "icon" || layer === "watermark") setActiveTab("icones");
  }, []);

  async function handleSaveDraft(exitAfter = false) {
    if (!card || isCancelled || submittingRef.current) return;
    submittingRef.current = true;
    setSavingMode("draft");
    setActionError(null);
    setInlineNotice(null);

    try {
      const res = await fetch(
        `/api/cards/${encodeURIComponent(card.id)}/draft`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ draft: design }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        card?: CardRecord;
        error?: string;
      };
      if (!res.ok || !data.card) {
        throw new Error(
          data.error || "Não foi possível guardar o rascunho. Tenta novamente."
        );
      }

      const savedDraft = data.card.studioDraft ?? design;
      setCard(data.card);
      setRestoredFromDraft(true);
      dispatch({ type: "MARK_SAVED", saved: savedDraft });
      announce("Rascunho guardado com sucesso.");

      if (exitAfter) {
        setLeaveConfirmOpen(false);
        router.push(`/app/cartoes?cardId=${encodeURIComponent(card.id)}`);
      } else {
        setInlineNotice("Rascunho guardado com segurança.");
        setReviewModal({ open: true, mode: "draft", receipt: null });
      }
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Erro de rede ao guardar rascunho. As tuas alterações foram mantidas no ecrã."
      );
    } finally {
      submittingRef.current = false;
      setSavingMode(null);
    }
  }

  async function handleSaveFinalDesign() {
    if (!card || isCancelled || submittingRef.current) return;
    submittingRef.current = true;
    setSavingMode("save");
    setActionError(null);
    setInlineNotice(null);

    try {
      const res = await fetch(`/api/cards/${encodeURIComponent(card.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          studioDesign: design,
          paymentAccountId: paymentAccountId || card.accountId,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        card?: CardRecord;
        receipt?: CardPaymentReceipt | null;
        error?: string;
      };
      if (!res.ok || !data.card) {
        throw new Error(
          data.error ||
            "Não foi possível guardar o design. Verifica os dados e tenta novamente."
        );
      }

      const savedDesign = data.card.studioDesign ?? design;
      setCard(data.card);
      setAppliedDesign(savedDesign);
      setRestoredFromDraft(false);
      dispatch({ type: "MARK_SAVED", saved: savedDesign });
      notifyFinancialMutation();
      announce("Design visual guardado e aplicado ao cartão.");
      setReviewModal({
        open: true,
        mode: "saved",
        receipt: data.receipt ?? null,
      });
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Falha de comunicação ao guardar o design. As tuas alterações não foram perdidas — tenta novamente."
      );
    } finally {
      submittingRef.current = false;
      setSavingMode(null);
    }
  }

  async function handleDiscardDraft() {
    if (!card || submittingRef.current) return;
    submittingRef.current = true;
    setSavingMode("discard");
    setActionError(null);

    try {
      const res = await fetch(
        `/api/cards/${encodeURIComponent(card.id)}/draft`,
        {
          method: "DELETE",
          credentials: "include",
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        card?: CardRecord;
        error?: string;
      };
      if (!res.ok || !data.card) {
        throw new Error(data.error || "Não foi possível descartar o rascunho.");
      }

      const resolved = resolveInitialStudioDesign(data.card);
      setCard(data.card);
      setAppliedDesign(resolved.appliedDesign);
      setRestoredFromDraft(false);
      dispatch({
        type: "INIT",
        design: resolved.appliedDesign,
        savedBaseline: resolved.appliedDesign,
      });
      setInlineNotice("Rascunho descartado. Design aplicado restaurado.");
      announce("Rascunho descartado.");
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Erro ao descartar rascunho."
      );
    } finally {
      submittingRef.current = false;
      setSavingMode(null);
    }
  }

  function handleResetToInitial() {
    if (!card) return;
    if (appliedDesign && !areStudioDesignsEqual(design, appliedDesign)) {
      dispatch({ type: "RESET_TO_TARGET", target: appliedDesign });
      setInlineNotice("Design reposto para a versão inicial do cartão.");
      announce("Design reposto para a versão inicial.");
    } else {
      const factory = buildFactoryDefaultStudioDesign(card);
      dispatch({ type: "RESET_TO_TARGET", target: factory });
      setInlineNotice("Design reposto para o estilo padrão WALK.");
      announce("Design reposto para o estilo padrão WALK.");
    }
    setSelectedLayer(null);
  }

  function handleResetToFactoryOriginal() {
    if (!card) return;
    const factory = buildFactoryDefaultStudioDesign(card);
    dispatch({ type: "RESET_TO_TARGET", target: factory });
    setSelectedLayer(null);
    setInlineNotice("Design reposto para o estilo original WALK.");
    announce("Design reposto para o estilo original WALK.");
  }

  function requestSaveConfirmation() {
    if (!card || isCancelled || isBusy) return;
    setActionError(null);
    setConfirmSaveOpen(true);
  }

  function requestExit() {
    if (isDirty) {
      setLeaveConfirmOpen(true);
      return;
    }
    router.push(
      card
        ? `/app/cartoes?cardId=${encodeURIComponent(card.id)}`
        : "/app/cartoes"
    );
  }

  // Loading Skeleton
  if (loading) {
    return (
      <div className="min-h-[100dvh] flex flex-col">
        <header className="h-16 border-b border-walk-border bg-walk-surface px-4 sm:px-6 flex items-center justify-between gap-4">
          <Skeleton className="h-8 w-44 rounded-xl" />
          <div className="flex gap-2">
            <Skeleton className="h-9 w-24 rounded-xl" />
            <Skeleton className="h-9 w-32 rounded-xl" />
          </div>
        </header>
        <div className="flex-1 max-w-[1440px] w-full mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_400px] gap-6">
          <Skeleton className="min-h-[380px] lg:min-h-[560px] rounded-[28px]" />
          <Skeleton className="min-h-[420px] rounded-[24px]" />
        </div>
      </div>
    );
  }

  // Error / Unauthorized / Not Found State
  if (loadError || !card) {
    const isForbidden = loadError?.status === 403;
    return (
      <div className="min-h-[100dvh] flex flex-col bg-walk-surface-alt">
        <header className="h-16 border-b border-walk-border bg-walk-surface px-4 sm:px-6 flex items-center justify-between">
          <Link
            href="/app/cartoes"
            className="inline-flex items-center gap-2 text-sm font-semibold text-walk-ink hover:text-walk-green-text"
          >
            <ArrowLeft className="h-4 w-4" /> Voltar aos Cartões
          </Link>
          <span className="text-sm font-bold text-walk-ink">
            Estúdio de cartões
          </span>
          <span className="w-20" aria-hidden="true" />
        </header>
        <div className="flex-1 flex items-center justify-center p-4 sm:p-6">
          <div
            data-testid="card-studio-error-state"
            className="max-w-md w-full rounded-3xl border border-walk-border bg-walk-surface p-6 sm:p-8 text-center space-y-4 shadow-sm"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/10 text-red-600 dark:text-red-400">
              {isForbidden ? (
                <Lock className="h-6 w-6" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-6 w-6" aria-hidden="true" />
              )}
            </div>
            <div className="space-y-1.5">
              <h1 className="text-lg font-bold text-walk-ink">
                {isForbidden
                  ? "Acesso não autorizado"
                  : loadError?.status === 404
                    ? "Cartão não encontrado"
                    : "Não foi possível abrir o estúdio"}
              </h1>
              <p className="text-sm text-walk-ink-secondary leading-relaxed">
                {loadError?.message ||
                  "Não foi possível carregar os dados deste cartão."}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
              {!isForbidden && loadError?.status !== 404 && (
                <Button onClick={() => void loadCard()}>
                  <RefreshCw className="h-4 w-4" /> Tentar novamente
                </Button>
              )}
              <Link href="/app/cartoes" className="w-full sm:w-auto">
                <Button variant="outline" className="w-full">
                  <ArrowLeft className="h-4 w-4" /> Voltar aos Cartões
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const isBusy = savingMode !== null;

  return (
    <div
      data-testid="card-studio-workspace"
      className="min-h-[100dvh] w-full max-w-full overflow-x-clip flex flex-col bg-walk-surface-alt"
    >
      {/* Screen-reader live announcer */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {/* Minimalist Dedicated Studio Header */}
      <header className="sticky top-0 z-30 border-b border-walk-border bg-walk-surface/95 backdrop-blur-md">
        <div className="max-w-[1480px] mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Back + Title + Status */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              data-testid="studio-back-button"
              onClick={requestExit}
              aria-label="Voltar aos Cartões"
              className="inline-flex h-9 w-9 sm:w-auto sm:px-3 items-center justify-center gap-1.5 rounded-xl border border-walk-border bg-walk-surface text-xs font-semibold text-walk-ink hover:bg-walk-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green shrink-0"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Cartões</span>
            </button>

            <div className="flex items-center gap-2 min-w-0">
              <WalkBrandMark
                variant="avatar"
                size={26}
                decorative
                className="hidden sm:block shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="text-sm sm:text-base font-bold tracking-tight text-walk-ink truncate">
                    Estúdio de cartões
                  </h1>
                  <span className="hidden md:inline-flex">
                    <StatusBadge tone={statusDisplay.tone}>
                      {statusDisplay.label}
                    </StatusBadge>
                  </span>
                </div>
                <p className="text-[11px] text-walk-ink-muted truncate">
                  {card.label} · {CARD_FORMAT_SPECS[card.kind].shortLabel} · ••••{" "}
                  {card.last4}
                </p>
              </div>
            </div>
          </div>

          {/* Center / Right: History Controls + Primary/Secondary Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Undo / Redo / Reset */}
            <div
              className="flex items-center gap-0.5 rounded-xl border border-walk-border bg-walk-surface-alt p-0.5"
              role="group"
              aria-label="Histórico de edições"
            >
              <button
                type="button"
                data-testid="studio-undo-button"
                disabled={!canUndo || isBusy || isCancelled}
                onClick={() => {
                  dispatch({ type: "UNDO" });
                  announce("Alteração desfeita.");
                }}
                title="Desfazer (Ctrl+Z)"
                aria-label="Desfazer"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-walk-ink hover:bg-walk-surface disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
              >
                <Undo2 className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                data-testid="studio-redo-button"
                disabled={!canRedo || isBusy || isCancelled}
                onClick={() => {
                  dispatch({ type: "REDO" });
                  announce("Alteração refeita.");
                }}
                title="Refazer (Ctrl+Shift+Z)"
                aria-label="Refazer"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-walk-ink hover:bg-walk-surface disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
              >
                <Redo2 className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                data-testid="studio-reset-button"
                disabled={isBusy || isCancelled}
                onClick={handleResetToInitial}
                title="Repor design inicial"
                aria-label="Repor design"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-walk-ink hover:bg-walk-surface disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {/* Desktop Save Draft / Cancel / Save Design */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="studio-save-draft-button"
              loading={savingMode === "draft"}
              disabled={isBusy || isCancelled}
              onClick={() => void handleSaveDraft(false)}
              className="hidden md:inline-flex"
            >
              <FileDown className="h-3.5 w-3.5" /> Guardar rascunho
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              data-testid="studio-cancel-button"
              disabled={isBusy}
              onClick={requestExit}
              className="hidden sm:inline-flex"
            >
              Cancelar
            </Button>

            <Button
              type="button"
              size="sm"
              data-testid="studio-save-design-button"
              loading={savingMode === "save"}
              disabled={isBusy || isCancelled}
              onClick={requestSaveConfirmation}
            >
              <Save className="h-3.5 w-3.5" />
              <span>Guardar design</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Main Studio Content */}
      <div className="flex-1 max-w-[1480px] w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 pb-24 md:pb-8 space-y-4 min-w-0">
        {/* Status / Draft Recovery / Feedback Banners */}
        <div className="md:hidden flex items-center justify-between gap-2">
          <StatusBadge tone={statusDisplay.tone}>
            {statusDisplay.label}
          </StatusBadge>
          <span className="text-[11px] text-walk-ink-muted">
            Pré-visualização em tempo real
          </span>
        </div>

        {isCancelled && (
          <AlertBanner
            tone="warning"
            title="Este cartão está cancelado"
            description="Cartões cancelados ficam em modo apenas de leitura e não podem receber novos designs ou rascunhos."
          />
        )}

        {restoredFromDraft && !isCancelled && (
          <div
            data-testid="studio-draft-restored-banner"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-walk-info/30 bg-walk-info-bg/60 px-4 py-2.5 text-xs text-walk-ink"
          >
            <span>
              <strong>Rascunho guardado recuperado:</strong> estás a continuar a partir do último rascunho guardado para este cartão.
            </span>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleDiscardDraft()}
              className="font-semibold text-walk-info hover:underline disabled:opacity-50"
            >
              {savingMode === "discard"
                ? "A descartar..."
                : "Descartar rascunho"}
            </button>
          </div>
        )}

        {inlineNotice && (
          <div
            role="status"
            className="flex items-center justify-between gap-2 rounded-2xl border border-walk-green/35 bg-walk-green-soft/60 px-4 py-2.5 text-xs font-medium text-walk-ink"
          >
            <span className="flex items-center gap-2">
              <Check className="h-4 w-4 text-walk-green-text shrink-0" />
              {inlineNotice}
            </span>
            <button
              type="button"
              aria-label="Fechar aviso"
              onClick={() => setInlineNotice(null)}
              className="text-walk-ink-muted hover:text-walk-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {actionError && (
          <AlertBanner
            tone="danger"
            title="Não foi possível concluir a gravação"
            description={actionError}
            action={
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setActionError(null)}
              >
                Fechar
              </Button>
            }
          />
        )}

        {/* Primary Split Studio Layout: Dominant Preview Left/Center + Creative Tools Right */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] xl:grid-cols-[minmax(0,1fr)_420px] gap-4 sm:gap-6 items-start min-w-0">
          <CardStudioStage
            card={card}
            currency={activeCurrency}
            design={design}
            selectedLayer={selectedLayer}
            onSelectLayer={handleSelectLayer}
            onPreviewChange={(next) =>
              dispatch({ type: "REPLACE_PRESENT", next })
            }
            onCommitChange={(next) => dispatch({ type: "COMMIT", next })}
            onAnnounce={announce}
            disabled={isBusy || isCancelled}
          />

          <CardStudioToolPanel
            activeTab={activeTab}
            onTabChange={setActiveTab}
            design={design}
            onCommitDesign={(next) => dispatch({ type: "COMMIT", next })}
            onSelectLayer={setSelectedLayer}
            pricing={pricing}
            accounts={accounts}
            paymentAccountId={paymentAccountId || card.accountId}
            onPaymentAccountChange={setPaymentAccountId}
            currency={activeCurrency}
            disabled={isBusy || isCancelled}
          />
        </div>

        {/* Area C — Resumo da personalização (Card type, applied customizations, known costs, draft/reset/confirm) */}
        <section
          data-testid="studio-summary-panel"
          aria-label="Resumo da personalização"
          className="rounded-[24px] border border-walk-border bg-walk-surface p-5 sm:p-6 shadow-walk-xs space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-walk-border pb-4">
            <div className="space-y-0.5">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-walk-green-text">
                Resumo da personalização
              </p>
              <h2 className="text-base sm:text-lg font-bold tracking-tight text-walk-ink">
                {CARD_FORMAT_SPECS[card.kind].name} · Plano{" "}
                {CARD_PLAN_CATALOG[design.planTier].name}
              </h2>
              <p className="text-xs text-walk-ink-secondary">
                {CARD_NETWORK_SPECS[design.network].name} ·{" "}
                {CARD_FUNCTION_SPECS[design.cardFunction].label} ·{" "}
                {CARD_MATERIAL_META[design.material]?.label ?? design.material}
              </p>
            </div>

            <div className="rounded-2xl border border-walk-border bg-walk-surface-alt px-4 py-2.5 text-left sm:text-right shrink-0">
              <p className="text-[11px] font-medium text-walk-ink-muted">
                Custo conhecido no sistema
              </p>
              <p
                data-testid="studio-summary-cost"
                className="font-mono text-base font-bold tabular-nums text-walk-ink"
              >
                {pricing.totalFeeEurMinor > 0
                  ? formatMinorMoney(pricing.totalFeeEurMinor, "EUR")
                  : "Sem custo adicional"}
              </p>
            </div>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {summaryItems.map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-walk-border/80 bg-walk-surface-alt/65 px-3.5 py-2.5"
              >
                <dt className="text-[11px] font-medium text-walk-ink-muted">
                  {item.label}
                </dt>
                <dd className="mt-0.5 text-xs font-semibold text-walk-ink truncate">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
            <p className="text-[11.5px] text-walk-ink-muted leading-relaxed max-w-2xl">
              <strong className="font-semibold text-walk-ink-secondary">
                Pré-visualização em ambiente Demo:
              </strong>{" "}
              o design é guardado e refletido imediatamente na tua carteira digital WALK. A produção física e aprovação bancária real dependem de integração futura com emissor certificado.
            </p>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                data-testid="studio-summary-reset-original"
                disabled={isBusy || isCancelled}
                onClick={handleResetToFactoryOriginal}
              >
                <RotateCcw className="h-3.5 w-3.5" /> Repor original
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={savingMode === "draft"}
                disabled={isBusy || isCancelled}
                onClick={() => void handleSaveDraft(false)}
              >
                <FileDown className="h-3.5 w-3.5" /> Guardar rascunho
              </Button>
              <Button
                type="button"
                size="sm"
                data-testid="studio-review-confirm-button"
                loading={savingMode === "save"}
                disabled={isBusy || isCancelled}
                onClick={requestSaveConfirmation}
              >
                <Save className="h-3.5 w-3.5" /> Rever e confirmar design
              </Button>
            </div>
          </div>
        </section>
      </div>

      {/* Mobile Sticky Bottom Action Bar */}
      <div className="md:hidden fixed inset-x-0 bottom-0 z-30 border-t border-walk-border bg-walk-surface/95 backdrop-blur-md px-3 py-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom,0px))] flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          loading={savingMode === "draft"}
          disabled={isBusy || isCancelled}
          onClick={() => void handleSaveDraft(false)}
          className="flex-1 min-h-[40px]"
        >
          <FileDown className="h-3.5 w-3.5" /> Rascunho
        </Button>
        <Button
          type="button"
          size="sm"
          loading={savingMode === "save"}
          disabled={isBusy || isCancelled}
          onClick={requestSaveConfirmation}
          className="flex-1 min-h-[40px]"
        >
          <Save className="h-3.5 w-3.5" /> Confirmar design
        </Button>
      </div>

      {/* Pre-Save Confirmation Modal (confirm changes before persisting) */}
      <Modal
        open={confirmSaveOpen}
        onClose={() => {
          if (!isBusy) setConfirmSaveOpen(false);
        }}
        title="Confirmar alterações do cartão"
        description="Revê o tipo de cartão, as personalizações aplicadas e eventuais custos antes de guardar."
      >
        <div
          data-testid="studio-confirm-save-modal"
          className="space-y-4"
        >
          <dl className="divide-y divide-walk-border rounded-2xl border border-walk-border bg-walk-surface-alt/50">
            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
              <dt className="text-walk-ink-secondary">Tipo de cartão</dt>
              <dd className="font-semibold text-walk-ink text-right">
                {CARD_FORMAT_SPECS[card.kind].name} ·{" "}
                {CARD_PLAN_CATALOG[design.planTier].name}
              </dd>
            </div>
            {summaryItems.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
              >
                <dt className="text-walk-ink-secondary">{item.label}</dt>
                <dd className="font-semibold text-walk-ink text-right truncate">
                  {item.value}
                </dd>
              </div>
            ))}
            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
              <dt className="text-walk-ink-secondary">Custo estimado</dt>
              <dd className="font-mono font-bold text-walk-ink tabular-nums">
                {pricing.totalFeeEurMinor > 0
                  ? formatMinorMoney(pricing.totalFeeEurMinor, "EUR")
                  : "Sem custo adicional"}
              </dd>
            </div>
          </dl>

          <p className="rounded-xl border border-walk-border bg-walk-info-bg/50 px-3.5 py-2.5 text-[11.5px] leading-relaxed text-walk-ink-secondary">
            <strong className="text-walk-ink">Ambiente Demo:</strong> ao confirmar, o design visual será associado ao teu cartão na carteira digital WALK. Não inicia produção industrial nem expedição física real.
          </p>

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              disabled={isBusy}
              onClick={() => setConfirmSaveOpen(false)}
            >
              Voltar à edição
            </Button>
            <Button
              type="button"
              data-testid="studio-confirm-save-submit"
              loading={savingMode === "save"}
              disabled={isBusy || isCancelled}
              onClick={() => {
                setConfirmSaveOpen(false);
                void handleSaveFinalDesign();
              }}
            >
              <Check className="h-4 w-4" /> Confirmar e guardar
            </Button>
          </div>
        </div>
      </Modal>

      {/* Unsaved Changes Exit Guard Modal */}
      <Modal
        open={leaveConfirmOpen}
        onClose={() => setLeaveConfirmOpen(false)}
        title="Tens alterações por guardar"
        description="Queres guardar o progresso como rascunho antes de sair do Estúdio de cartões?"
      >
        <div
          data-testid="studio-unsaved-modal"
          className="space-y-4"
        >
          <p className="text-xs text-walk-ink-secondary leading-relaxed">
            Se saíres sem guardar, as alterações feitas desde a última gravação serão descartadas.
          </p>
          <div className="flex flex-col sm:flex-row justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setLeaveConfirmOpen(false)}
            >
              Continuar a editar
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setLeaveConfirmOpen(false);
                router.push(
                  `/app/cartoes?cardId=${encodeURIComponent(card.id)}`
                );
              }}
            >
              Sair sem guardar
            </Button>
            {!isCancelled && (
              <Button
                type="button"
                loading={savingMode === "draft"}
                onClick={() => void handleSaveDraft(true)}
              >
                Guardar rascunho e sair
              </Button>
            )}
          </div>
        </div>
      </Modal>

      {/* Post-Save Design Review Summary Modal */}
      <CardDesignReviewModal
        open={reviewModal.open}
        mode={reviewModal.mode}
        card={card}
        currency={activeCurrency}
        design={design}
        receipt={reviewModal.receipt}
        onContinueEditing={() =>
          setReviewModal((prev) => ({ ...prev, open: false }))
        }
        onReturnToCards={() => {
          setReviewModal((prev) => ({ ...prev, open: false }));
          router.push(`/app/cartoes?cardId=${encodeURIComponent(card.id)}`);
        }}
      />
    </div>
  );
}
