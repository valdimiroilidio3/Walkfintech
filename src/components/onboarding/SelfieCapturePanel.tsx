"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, RefreshCw, ShieldAlert, X } from "lucide-react";
import { AuthButton, AuthFeedback } from "@/components/auth/AuthPrimitives";
import type { KycDocumentRecord } from "@/lib/types";

interface SelfieCapturePanelProps {
  existingSelfie: KycDocumentRecord | null;
  onUploaded: (doc: KycDocumentRecord) => void;
  onCancelLater?: () => void;
}

export function SelfieCapturePanel({
  existingSelfie,
  onUploaded,
  onCancelLater,
}: SelfieCapturePanelProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraState, setCameraState] = useState<
    "idle" | "requesting" | "live" | "captured"
  >("idle");
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function stopCameraStream() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }

  // Always stop video tracks when leaving the step or unmounting
  useEffect(() => {
    return () => {
      stopCameraStream();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  async function startCamera() {
    setError(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setError(
        "Este dispositivo ou navegador não disponibiliza acesso à câmara. Podes continuar mais tarde num dispositivo com câmara."
      );
      return;
    }

    setCameraState("requesting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 960 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;
      setCameraState("live");

      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      });
    } catch (err) {
      stopCameraStream();
      setCameraState("idle");
      if (err instanceof DOMException && err.name === "NotAllowedError") {
        setError(
          "Permissão da câmara recusada. Ativa o acesso à câmara nas definições do navegador para repetir."
        );
      } else if (err instanceof DOMException && err.name === "NotFoundError") {
        setError("Não foi detetada nenhuma câmara disponível neste dispositivo.");
      } else {
        setError("Não foi possível iniciar a câmara neste momento.");
      }
    }
  }

  function captureFrame() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, width, height);
    stopCameraStream();

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setError("Não foi possível gerar a captura. Tenta novamente.");
          setCameraState("idle");
          return;
        }
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        const nextUrl = URL.createObjectURL(blob);
        setCapturedBlob(blob);
        setPreviewUrl(nextUrl);
        setCameraState("captured");
      },
      "image/jpeg",
      0.88
    );
  }

  function handleRetake() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setCapturedBlob(null);
    setError(null);
    void startCamera();
  }

  async function handleUploadCapture() {
    if (!capturedBlob || uploading) return;
    setUploading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("kind", "selfie");
      formData.append("file", capturedBlob, "selfie-walk.jpg");

      const res = await fetch("/api/kyc/documents", {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      const data = (await res.json()) as {
        document?: KycDocumentRecord;
        error?: string;
      };

      if (!res.ok || !data.document) {
        setError(data.error || "Não foi possível enviar a captura facial.");
        return;
      }

      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      setCapturedBlob(null);
      setCameraState("idle");
      onUploaded(data.document);
    } catch {
      setError("Erro de rede ao enviar a captura facial.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-white/10 bg-[#080B0A]/75 p-4 space-y-2.5 text-xs text-[#A7B0AA]">
        <p className="font-semibold text-[#FFFFFF]">
          Antes de ativar a câmara, verifica:
        </p>
        <ul className="space-y-1.5 list-disc pl-4">
          <li>
            <strong className="text-white/90">Finalidade:</strong> a imagem será
            enviada exclusivamente para o fornecedor autorizado de verificação
            biométrica — nunca para serviços terceiros não autorizados.
          </li>
          <li>
            <strong className="text-white/90">Iluminação:</strong> escolhe um
            local bem iluminado, sem contraluz forte nem reflexos em óculos.
          </li>
          <li>
            <strong className="text-white/90">Enquadramento:</strong> mantém o
            rosto centrado e totalmente visível na moldura.
          </li>
        </ul>
      </div>

      {existingSelfie && cameraState === "idle" && (
        <div
          role="status"
          className="rounded-2xl border border-[#21F58A]/30 bg-[#003328]/45 p-4 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <CheckCircle2 className="h-5 w-5 text-[#21F58A] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#FFFFFF] truncate">
                Captura facial recebida
              </p>
              <p className="text-xs text-[#A7B0AA]">
                Aguarda validação real pelo fornecedor biométrico autorizado.
              </p>
            </div>
          </div>
          <AuthButton
            type="button"
            variant="secondary"
            size="md"
            fullWidth={false}
            onClick={() => void startCamera()}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Repetir
          </AuthButton>
        </div>
      )}

      {error && (
        <AuthFeedback
          tone="error"
          title="Captura indisponível"
          description={error}
        />
      )}

      <canvas ref={canvasRef} className="hidden" aria-hidden="true" />

      {cameraState === "idle" && !existingSelfie && (
        <div className="rounded-2xl border border-dashed border-white/18 bg-[#080B0A]/60 p-6 text-center space-y-4">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-[#003328] border border-[#21F58A]/25 text-[#21F58A] flex items-center justify-center">
            <Camera className="h-7 w-7" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[#FFFFFF]">
              A câmara só é ativada com a tua autorização
            </p>
            <p className="text-xs text-[#A7B0AA]">
              Podes repetir a captura ou cancelar e continuar mais tarde.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5">
            <AuthButton
              type="button"
              size="md"
              fullWidth={false}
              onClick={() => void startCamera()}
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              Ativar câmara
            </AuthButton>
            {onCancelLater && (
              <AuthButton
                type="button"
                variant="secondary"
                size="md"
                fullWidth={false}
                onClick={onCancelLater}
              >
                Continuar mais tarde
              </AuthButton>
            )}
          </div>
        </div>
      )}

      {cameraState === "requesting" && (
        <div className="rounded-2xl border border-white/12 bg-[#080B0A]/75 p-8 text-center text-sm text-[#A7B0AA]">
          A solicitar permissão de acesso à câmara...
        </div>
      )}

      {cameraState === "live" && (
        <div className="space-y-4">
          <div className="relative overflow-hidden rounded-2xl border border-[#21F58A]/35 bg-[#080B0A] aspect-[4/3]">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="h-full w-full object-cover"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
            >
              <div className="h-48 w-36 sm:h-56 sm:w-44 rounded-full border-2 border-dashed border-[#21F58A]/80" />
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <AuthButton type="button" size="md" onClick={captureFrame}>
              <Camera className="h-4 w-4" aria-hidden="true" />
              Capturar rosto
            </AuthButton>
            <AuthButton
              type="button"
              variant="secondary"
              size="md"
              onClick={() => {
                stopCameraStream();
                setCameraState("idle");
              }}
            >
              <X className="h-4 w-4" aria-hidden="true" />
              Cancelar
            </AuthButton>
          </div>
        </div>
      )}

      {cameraState === "captured" && previewUrl && (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#080B0A] aspect-[4/3]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt="Pré-visualização da captura facial"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 flex items-start gap-2 text-xs text-[#A7B0AA]">
            <ShieldAlert className="h-4 w-4 text-[#21F58A] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              A validação biométrica real será efetuada exclusivamente pelo
              fornecedor autorizado após submissão — este passo não aprova a
              correspondência facial localmente.
            </span>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <AuthButton
              type="button"
              size="md"
              loading={uploading}
              onClick={() => void handleUploadCapture()}
            >
              Confirmar e guardar captura
            </AuthButton>
            <AuthButton
              type="button"
              variant="secondary"
              size="md"
              disabled={uploading}
              onClick={handleRetake}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Repetir captura
            </AuthButton>
          </div>
        </div>
      )}
    </div>
  );
}
