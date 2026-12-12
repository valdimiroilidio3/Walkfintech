"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import jsQR from "jsqr";
import {
  Camera,
  CheckCircle2,
  Copy,
  Download,
  ImagePlus,
  QrCode,
  RefreshCw,
  Send,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { useAppContext } from "@/components/app/AppContext";
import type { CurrencyCode } from "@/lib/services/qr-pay.service";

function PageHeader({ title, subtitle, action }: { title: string; subtitle: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="walk-page-title text-[var(--text-primary)]">{title}</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-xs ${className}`}>
      {children}
    </div>
  );
}

function Badge({ children }: { children: React.ReactNode; variant?: string }) {
  return (
    <span className="inline-flex items-center rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-500">
      {children}
    </span>
  );
}

function Button({
  children,
  variant = "primary",
  size = "md",
  loading = false,
  className = "",
  disabled,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "md";
  loading?: boolean;
}) {
  const base = "inline-flex items-center justify-center rounded-xl font-semibold transition-colors disabled:opacity-50";
  const sizes = size === "sm" ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm";
  const variants =
    variant === "secondary"
      ? "border border-[var(--border-default)] bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
      : variant === "ghost"
        ? "text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)]"
        : "bg-walk-forest text-white hover:bg-walk-forest/90";
  return (
    <button disabled={disabled || loading} className={`${base} ${sizes} ${variants} ${className}`} {...props}>
      {loading ? "A processar..." : children}
    </button>
  );
}

type QrTab = "my-qr" | "scan" | "request";

interface QrRequestItem {
  id: string;
  token: string;
  payload: string;
  amountCents: number | null;
  currency: CurrencyCode;
  description: string | null;
  status: "pending" | "paid" | "expired" | "cancelled";
  createdAt: string;
  expiresAt: string;
}

interface ResolvedRecipient {
  token: string;
  type: "walk_pay" | "walk_request";
  recipientDisplayName: string;
  recipientInitials: string;
  recipientAvatarUrl: string | null;
  amountCents: number | null;
  currency: CurrencyCode;
  description: string | null;
  requestId: string | null;
}

function formatMoney(cents: number, currency: CurrencyCode): string {
  return new Intl.NumberFormat("pt-PT", {
    style: "currency",
    currency,
  }).format(cents / 100);
}

export default function QrPayPage() {
  const { user, refreshUser } = useAppContext();
  const [activeTab, setActiveTab] = useState<QrTab>("my-qr");

  // My QR state
  const [myPayload, setMyPayload] = useState<string>("");
  const [myQrDataUrl, setMyQrDataUrl] = useState<string>("");
  const [requests, setRequests] = useState<QrRequestItem[]>([]);
  const [loadingMe, setLoadingMe] = useState(true);
  const [rotating, setRotating] = useState(false);
  const [copied, setCopied] = useState(false);

  // Scan / Send state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState("");
  const [resolving, setResolving] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [resolved, setResolved] = useState<ResolvedRecipient | null>(null);
  const [sendAmount, setSendAmount] = useState("25.00");
  const [sendCurrency, setSendCurrency] = useState<CurrencyCode>("EUR");
  const [sendDescription, setSendDescription] = useState("");
  const [confirmStep, setConfirmStep] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendSuccess, setSendSuccess] = useState<{
    id: string;
    amountCents: number;
    currency: CurrencyCode;
    recipient: string;
  } | null>(null);

  // Request money state
  const [reqAmount, setReqAmount] = useState("");
  const [reqCurrency, setReqCurrency] = useState<CurrencyCode>("EUR");
  const [reqDescription, setReqDescription] = useState("");
  const [creatingReq, setCreatingReq] = useState(false);
  const [reqError, setReqError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const loadMyQr = useCallback(async () => {
    setLoadingMe(true);
    try {
      const res = await fetch("/api/qr-pay/me", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setMyPayload(data.payload || "");
      setRequests(data.requests || []);
      if (data.payload) {
        const url = await QRCode.toDataURL(data.payload, {
          width: 320,
          margin: 2,
          color: { dark: "#050505", light: "#FFFFFF" },
        });
        setMyQrDataUrl(url);
      }
    } finally {
      setLoadingMe(false);
    }
  }, []);

  useEffect(() => {
    void loadMyQr();
  }, [loadMyQr]);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const handleResolvePayload = useCallback(
    async (raw: string) => {
      if (!raw.trim() || resolving) return;
      setResolving(true);
      setScanError(null);
      try {
        const res = await fetch("/api/qr-pay/resolve", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ payload: raw.trim() }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || "Código QR inválido.");
        }
        stopCamera();
        const r = data.recipient as ResolvedRecipient;
        setResolved(r);
        if (r.amountCents !== null) {
          setSendAmount((r.amountCents / 100).toFixed(2));
        }
        setSendCurrency(r.currency);
        if (r.description) {
          setSendDescription(r.description);
        }
        setConfirmStep(false);
        setSendSuccess(null);
      } catch (err) {
        setScanError(
          err instanceof Error ? err.message : "Não foi possível validar o QR.",
        );
      } finally {
        setResolving(false);
      }
    },
    [resolving, stopCamera],
  );

  async function startCamera() {
    setCameraError(null);
    setScanError(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setCameraError(
        "A câmara não está disponível neste navegador. Podes importar uma imagem ou colar o código manualmente.",
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      const tick = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!video || !canvas || !streamRef.current) return;
        if (video.readyState === video.HAVE_ENOUGH_DATA) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imgData.data, imgData.width, imgData.height);
            if (code?.data) {
              void handleResolvePayload(code.data);
              return;
            }
          }
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      setCameraError(
        "Permissão de câmara recusada ou indisponível. Usa a importação de imagem ou o código manual.",
      );
      stopCamera();
    }
  }

  async function handleImageImport(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setScanError(null);
    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Erro ao processar imagem.");
      ctx.drawImage(bitmap, 0, 0);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(imgData.data, imgData.width, imgData.height);
      if (!code?.data) {
        throw new Error("Nenhum código QR válido encontrado na imagem.");
      }
      await handleResolvePayload(code.data);
    } catch (err) {
      setScanError(
        err instanceof Error ? err.message : "Erro ao ler código QR da imagem.",
      );
    }
  }

  async function handleRotateToken() {
    setRotating(true);
    try {
      const res = await fetch("/api/qr-pay/tokens", { method: "POST" });
      if (!res.ok) return;
      await loadMyQr();
    } finally {
      setRotating(false);
    }
  }

  async function handleCopyPayload(text: string) {
    if (!text) return;
    await navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function handleExecuteTransfer() {
    if (!resolved || sending) return;
    const cents = Math.round(Number(sendAmount) * 100);
    if (!Number.isFinite(cents) || cents <= 0) {
      setScanError("Introduz um montante válido.");
      return;
    }
    setSending(true);
    setScanError(null);
    try {
      const idempotencyKey = `qr_${crypto.randomUUID()}`;
      const res = await fetch("/api/qr-pay/transfers", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          token: resolved.token,
          type: resolved.type,
          amountCents: cents,
          currency: sendCurrency,
          description: sendDescription,
          idempotencyKey,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Falha ao executar transferência DEMO.");
      }
      setSendSuccess({
        id: data.transfer.id,
        amountCents: cents,
        currency: sendCurrency,
        recipient: resolved.recipientDisplayName,
      });
      setResolved(null);
      setConfirmStep(false);
      await refreshUser();
    } catch (err) {
      setScanError(
        err instanceof Error ? err.message : "Erro ao enviar transferência DEMO.",
      );
    } finally {
      setSending(false);
    }
  }

  async function handleCreateRequest() {
    setCreatingReq(true);
    setReqError(null);
    try {
      const parsedAmount = reqAmount.trim()
        ? Math.round(Number(reqAmount) * 100)
        : null;
      const res = await fetch("/api/qr-pay/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountCents: parsedAmount,
          currency: reqCurrency,
          description: reqDescription,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Não foi possível criar o pedido.");
      }
      setReqAmount("");
      setReqDescription("");
      await loadMyQr();
    } catch (err) {
      setReqError(
        err instanceof Error ? err.message : "Erro ao criar pedido QR.",
      );
    } finally {
      setCreatingReq(false);
    }
  }

  async function handleCancelRequest(id: string) {
    await fetch(`/api/qr-pay/requests/${id}/cancel`, { method: "POST" });
    await loadMyQr();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="WALK QR Pay"
        subtitle="Envia, recebe e pede pagamentos instantâneos por código QR em ambiente DEMO."
        action={
          <Badge variant="warning">Modo DEMO · Sem dinheiro real</Badge>
        }
      />

      {/* Tab switcher */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            stopCamera();
            setActiveTab("my-qr");
          }}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === "my-qr"
              ? "bg-walk-forest text-white"
              : "border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
        >
          <QrCode className="h-4 w-4" />
          O meu QR
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("scan")}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === "scan"
              ? "bg-walk-forest text-white"
              : "border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
        >
          <Send className="h-4 w-4" />
          Enviar por QR
        </button>
        <button
          type="button"
          onClick={() => {
            stopCamera();
            setActiveTab("request");
          }}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === "request"
              ? "bg-walk-forest text-white"
              : "border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
        >
          <ImagePlus className="h-4 w-4" />
          Pedir dinheiro
        </button>
      </div>

      {/* TAB 1: O MEU QR */}
      {activeTab === "my-qr" && (
        <Card className="mx-auto max-w-md p-6 text-center">
          <div className="mb-4 flex flex-col items-center">
            <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-walk-forest text-sm font-bold text-white">
              {user?.fullName?.slice(0, 2).toUpperCase() || "WK"}
            </div>
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              {user?.fullName || "Utilizador WALK"}
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Mostra este código para receber transferências DEMO
            </p>
          </div>

          <div className="mx-auto mb-5 flex h-64 w-64 items-center justify-center rounded-2xl border border-[var(--border-default)] bg-white p-3">
            {loadingMe ? (
              <span className="text-xs text-slate-500">A gerar QR…</span>
            ) : myQrDataUrl ? (
              <img
                src={myQrDataUrl}
                alt="Código QR pessoal WALK"
                className="h-full w-full object-contain"
              />
            ) : (
              <span className="text-xs text-red-500">Erro ao gerar QR</span>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void handleCopyPayload(myPayload)}
              disabled={!myPayload}
            >
              <Copy className="mr-1.5 h-3.5 w-3.5" />
              {copied ? "Copiado!" : "Copiar código"}
            </Button>
            {myQrDataUrl && (
              <a
                href={myQrDataUrl}
                download="walk-qr-pay.png"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-default)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]"
              >
                <Download className="h-3.5 w-3.5" />
                Guardar PNG
              </a>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void handleRotateToken()}
              loading={rotating}
            >
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Renovar QR
            </Button>
          </div>
        </Card>
      )}

      {/* TAB 2: ENVIAR POR QR */}
      {activeTab === "scan" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-5 space-y-4">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              1. Digitalizar ou importar QR
            </h2>

            {cameraActive ? (
              <div className="relative overflow-hidden rounded-2xl border border-[var(--border-default)] bg-black">
                <video
                  ref={videoRef}
                  className="aspect-square w-full object-cover"
                  playsInline
                  muted
                />
                <canvas ref={canvasRef} className="hidden" />
                <button
                  type="button"
                  onClick={stopCamera}
                  className="absolute bottom-3 right-3 rounded-full bg-black/75 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Parar câmara
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <Button type="button" onClick={() => void startCamera()}>
                  <Camera className="mr-2 h-4 w-4" />
                  Abrir câmara
                </Button>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-secondary)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-muted)]">
                  <ImagePlus className="h-4 w-4" />
                  Importar imagem
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleImageImport(e)}
                  />
                </label>
              </div>
            )}

            {cameraError && (
              <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-500">
                {cameraError}
              </p>
            )}

            <div className="space-y-2 border-t border-[var(--border-subtle)] pt-4">
              <label className="block text-xs font-semibold text-[var(--text-muted)]">
                Ou cola o código QR manualmente
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  placeholder='{"version":1,"type":"walk_pay","token":"..."}'
                  className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-secondary)] px-3 py-2 text-xs text-[var(--text-primary)]"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  loading={resolving}
                  onClick={() => void handleResolvePayload(manualCode)}
                >
                  Validar
                </Button>
              </div>
            </div>

            {scanError && (
              <div className="flex items-start gap-2 rounded-xl bg-red-500/10 p-3 text-xs text-red-400">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{scanError}</span>
              </div>
            )}
          </Card>

          <Card className="p-5 space-y-4">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              2. Confirmação da transferência DEMO
            </h2>

            {sendSuccess ? (
              <div className="space-y-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                <div className="flex items-center gap-2 text-emerald-400">
                  <CheckCircle2 className="h-5 w-5" />
                  <span className="font-bold">Transferência DEMO concluída</span>
                </div>
                <p className="text-sm text-[var(--text-primary)]">
                  Enviaste{" "}
                  <strong>
                    {formatMoney(sendSuccess.amountCents, sendSuccess.currency)}
                  </strong>{" "}
                  para <strong>{sendSuccess.recipient}</strong>.
                </p>
                <div className="flex gap-2 pt-1">
                  <Link
                    href="/app/movimentos"
                    className="rounded-xl bg-walk-forest px-3 py-2 text-xs font-semibold text-white"
                  >
                    Ver movimentos
                  </Link>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setSendSuccess(null)}
                  >
                    Novo envio
                  </Button>
                </div>
              </div>
            ) : !resolved ? (
              <p className="text-sm text-[var(--text-muted)]">
                Digitaliza um código QR ou cola o payload ao lado para identificar o destinatário antes de enviar.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center gap-3 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-secondary)] p-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-walk-forest text-xs font-bold text-white">
                    {resolved.recipientInitials}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[var(--text-primary)]">
                      {resolved.recipientDisplayName}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {resolved.type === "walk_request"
                        ? "Pedido de pagamento QR"
                        : "QR Pessoal WALK"}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
                      Montante
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={sendAmount}
                      disabled={resolved.amountCents !== null || confirmStep}
                      onChange={(e) => setSendAmount(e.target.value)}
                      className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-secondary)] px-3 py-2 text-sm text-[var(--text-primary)]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
                      Moeda
                    </label>
                    <select
                      value={sendCurrency}
                      disabled={resolved.type === "walk_request" || confirmStep}
                      onChange={(e) =>
                        setSendCurrency(e.target.value as CurrencyCode)
                      }
                      className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-secondary)] px-3 py-2 text-sm text-[var(--text-primary)]"
                    >
                      <option value="EUR">EUR</option>
                      <option value="USD">USD</option>
                      <option value="GBP">GBP</option>
                      <option value="MZN">MZN</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
                    Descrição (opcional)
                  </label>
                  <input
                    type="text"
                    value={sendDescription}
                    disabled={confirmStep}
                    onChange={(e) => setSendDescription(e.target.value)}
                    placeholder="Ex: Jantar, divisão de conta"
                    className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-secondary)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  />
                </div>

                {!confirmStep ? (
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      onClick={() => setConfirmStep(true)}
                      className="flex-1"
                    >
                      Rever e confirmar
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setResolved(null)}
                    >
                      Cancelar
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3">
                    <p className="text-xs text-[var(--text-primary)]">
                      Confirmas o envio DEMO de{" "}
                      <strong>
                        {sendAmount} {sendCurrency}
                      </strong>{" "}
                      para <strong>{resolved.recipientDisplayName}</strong>?
                    </p>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        loading={sending}
                        onClick={() => void handleExecuteTransfer()}
                        className="flex-1"
                      >
                        Confirmar envio DEMO
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => setConfirmStep(false)}
                      >
                        Voltar
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 3: PEDIR DINHEIRO */}
      {activeTab === "request" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-5 space-y-4">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Criar pedido de pagamento QR
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
                  Montante (opcional)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={reqAmount}
                  onChange={(e) => setReqAmount(e.target.value)}
                  placeholder="Ex: 15.00"
                  className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-secondary)] px-3 py-2 text-sm text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
                  Moeda
                </label>
                <select
                  value={reqCurrency}
                  onChange={(e) =>
                    setReqCurrency(e.target.value as CurrencyCode)
                  }
                  className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-secondary)] px-3 py-2 text-sm text-[var(--text-primary)]"
                >
                  <option value="EUR">EUR</option>
                  <option value="USD">USD</option>
                  <option value="GBP">GBP</option>
                  <option value="MZN">MZN</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
                Descrição (opcional)
              </label>
              <input
                type="text"
                value={reqDescription}
                onChange={(e) => setReqDescription(e.target.value)}
                placeholder="Ex: Bilhete de concerto"
                className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-secondary)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
            </div>
            {reqError && <p className="text-xs text-red-400">{reqError}</p>}
            <Button
              type="button"
              loading={creatingReq}
              onClick={() => void handleCreateRequest()}
            >
              Gerar pedido QR
            </Button>
          </Card>

          <Card className="p-5 space-y-3">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Os teus pedidos QR
            </h2>
            {requests.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">
                Ainda não criaste pedidos de pagamento QR.
              </p>
            ) : (
              <div className="space-y-2.5">
                {requests.map((req) => (
                  <div
                    key={req.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-secondary)] p-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-[var(--text-primary)]">
                        {req.amountCents !== null
                          ? formatMoney(req.amountCents, req.currency)
                          : `Valor aberto (${req.currency})`}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {req.description || "Sem descrição"} ·{" "}
                        <span className="uppercase">{req.status}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {req.status === "pending" && (
                        <>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => void handleCopyPayload(req.payload)}
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => void handleCancelRequest(req.id)}
                          >
                            <XCircle className="h-3.5 w-3.5 text-red-400" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
