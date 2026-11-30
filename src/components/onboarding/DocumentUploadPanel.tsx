"use client";

import { useRef, useState, type ChangeEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { AuthButton, AuthFeedback } from "@/components/auth/AuthPrimitives";
import type {
  KycCountryRequirements,
  KycDocumentKind,
  KycDocumentRecord,
  KycIdDocumentType,
  KycProfileRecord,
} from "@/lib/types";

const MAX_BYTES = 8 * 1024 * 1024;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const DOC_STATUS_LABELS: Record<KycDocumentRecord["status"], string> = {
  received: "Recebido com segurança",
  pending_provider: "Guardado (aguarda fornecedor KYC)",
  under_review: "Em análise",
  verified: "Verificado",
  rejected: "Rejeitado — substitui o documento",
  deleted: "Removido",
};

interface DocumentUploadPanelProps {
  kind: Extract<KycDocumentKind, "identity_document" | "proof_of_address">;
  requirements: KycCountryRequirements;
  existingDocument: KycDocumentRecord | null;
  selectedDocumentType: KycIdDocumentType;
  onSelectDocumentType?: (docType: KycIdDocumentType) => void;
  providerConfigured: boolean;
  onDocumentUpdated: (doc: KycDocumentRecord | null, profile?: KycProfileRecord) => void;
}

export function DocumentUploadPanel({
  kind,
  requirements,
  existingDocument,
  selectedDocumentType,
  onSelectDocumentType,
  providerConfigured,
  onDocumentUpdated,
}: DocumentUploadPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isIdentity = kind === "identity_document";

  function uploadFileWithProgress(file: File): Promise<{
    ok: boolean;
    status: number;
    data: { document?: KycDocumentRecord; kycProfile?: KycProfileRecord; error?: string };
  }> {
    return new Promise((resolve, reject) => {
      const formData = new FormData();
      formData.append("kind", kind);
      if (isIdentity) {
        formData.append("documentType", selectedDocumentType);
      }
      formData.append("file", file, file.name);

      if (typeof XMLHttpRequest !== "undefined") {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/kyc/documents");
        xhr.withCredentials = true;

        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable && ev.total > 0) {
            setUploadProgress(Math.min(95, Math.round((ev.loaded / ev.total) * 100)));
          }
        };

        xhr.onload = () => {
          setUploadProgress(100);
          try {
            const parsed = JSON.parse(xhr.responseText || "{}");
            resolve({
              ok: xhr.status >= 200 && xhr.status < 300,
              status: xhr.status,
              data: parsed,
            });
          } catch {
            resolve({
              ok: false,
              status: xhr.status,
              data: { error: "Resposta inesperada ao carregar documento." },
            });
          }
        };

        xhr.onerror = () => reject(new Error("Erro de rede durante o envio."));
        xhr.send(formData);
        return;
      }

      fetch("/api/kyc/documents", {
        method: "POST",
        credentials: "include",
        body: formData,
      })
        .then(async (res) => {
          const data = await res.json();
          setUploadProgress(100);
          resolve({ ok: res.ok, status: res.status, data });
        })
        .catch(reject);
    });
  }

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || uploading) return;

    setError(null);
    setSuccessMsg(null);

    if (file.size > MAX_BYTES) {
      setError(
        `O ficheiro "${file.name}" (${formatBytes(file.size)}) excede o limite máximo de 8 MB.`
      );
      return;
    }

    const allowedClientTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/pdf",
    ];
    if (file.type && !allowedClientTypes.includes(file.type)) {
      setError(
        "Formato não suportado. Envia um ficheiro JPEG, PNG, WebP ou PDF."
      );
      return;
    }

    setUploading(true);
    setUploadProgress(10);
    try {
      const result = await uploadFileWithProgress(file);
      if (!result.ok || !result.data.document) {
        setError(
          result.data.error ||
            "O ficheiro foi recusado na validação de segurança do servidor."
        );
        return;
      }

      setSuccessMsg(
        "Ficheiro validado no servidor e encriptado em armazenamento privado."
      );
      onDocumentUpdated(result.data.document, result.data.kycProfile);
    } catch {
      setError("Falha de rede durante o envio. Tenta novamente.");
    } finally {
      setUploading(false);
    }
  }

  async function handleRemoveDocument() {
    if (!existingDocument || deleting) return;
    setDeleting(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await fetch(`/api/kyc/documents/${existingDocument.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = (await res.json()) as { deleted?: boolean; error?: string };
      if (!res.ok || !data.deleted) {
        setError(data.error || "Não foi possível remover o documento.");
        return;
      }
      onDocumentUpdated(null);
    } catch {
      setError("Erro de rede ao remover documento.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-5">
      {isIdentity && onSelectDocumentType && (
        <fieldset className="space-y-2.5">
          <legend className="text-xs font-semibold uppercase tracking-wider text-[#A7B0AA]">
            Tipo de documento aceite ({requirements.country})
          </legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {requirements.acceptedDocumentTypes.map((opt) => {
              const active = selectedDocumentType === opt.type;
              return (
                <button
                  key={opt.type}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectDocumentType(opt.type)}
                  className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21F58A] ${
                    active
                      ? "border-[#21F58A]/70 bg-[#003328]/70 text-[#FFFFFF]"
                      : "border-white/12 bg-[#080B0A]/65 text-white/80 hover:border-white/25"
                  }`}
                >
                  <p className="text-sm font-semibold">{opt.label}</p>
                  <p className="text-[11.5px] text-[#A7B0AA] mt-0.5 leading-snug">
                    {opt.hint}
                  </p>
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      {!providerConfigured && (
        <div
          role="note"
          className="rounded-2xl border border-[#21F58A]/25 bg-[#003328]/40 px-4 py-3 text-xs text-[#A7B0AA] flex items-start gap-2.5"
        >
          <ShieldCheck
            className="h-4 w-4 text-[#21F58A] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <p className="leading-relaxed">
            <strong className="text-[#FFFFFF]">
              Integração KYC preparada (sem validação automática simulada):
            </strong>{" "}
            o teu ficheiro é validado por assinatura binária (magic bytes) e
            guardado encriptado em armazenamento privado no servidor, mas a
            leitura e aprovação real de identidade depende da configuração de um
            fornecedor KYC externo.
          </p>
        </div>
      )}

      {error && (
        <AuthFeedback
          tone="error"
          title="Documento não aceite"
          description={error}
        />
      )}

      {successMsg && !error && (
        <AuthFeedback tone="success" title={successMsg} />
      )}

      {/* Existing Uploaded Document Card */}
      {existingDocument && (
        <div
          className={`rounded-2xl border p-4 space-y-3 ${
            existingDocument.status === "rejected"
              ? "border-[#F87171]/45 bg-[#7F1D1D]/20"
              : "border-[#21F58A]/35 bg-[#003328]/40"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="h-10 w-10 rounded-xl bg-[#111713] border border-white/12 flex items-center justify-center shrink-0">
                {existingDocument.status === "rejected" ? (
                  <AlertCircle className="h-5 w-5 text-[#FCA5A5]" aria-hidden="true" />
                ) : (
                  <FileText className="h-5 w-5 text-[#21F58A]" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0 space-y-0.5">
                <p className="text-sm font-semibold text-[#FFFFFF] truncate">
                  {existingDocument.originalFilename}
                </p>
                <p className="text-xs text-[#A7B0AA]">
                  {formatBytes(existingDocument.sizeBytes)} ·{" "}
                  {existingDocument.mimeType}
                </p>
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#21F58A] pt-0.5">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {DOC_STATUS_LABELS[existingDocument.status]}
                </p>
              </div>
            </div>

            {existingDocument.status !== "verified" && (
              <button
                type="button"
                disabled={deleting || uploading}
                onClick={() => void handleRemoveDocument()}
                aria-label="Remover documento enviado"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/12 bg-white/[0.04] text-[#A7B0AA] hover:text-[#FCA5A5] hover:border-[#F87171]/40 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {existingDocument.rejectionReason && (
            <p className="text-xs text-[#FCA5A5] border-t border-white/10 pt-2">
              {existingDocument.rejectionReason}
            </p>
          )}
        </div>
      )}

      {/* Upload Dropzone & Progress */}
      <div className="rounded-2xl border border-dashed border-white/20 bg-[#080B0A]/65 p-5 text-center space-y-3.5">
        <input
          ref={fileInputRef}
          id={`kyc-upload-${kind}`}
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          className="sr-only"
          onChange={handleFileChange}
          disabled={uploading}
        />

        <div className="mx-auto h-11 w-11 rounded-2xl bg-[#003328] border border-[#21F58A]/25 text-[#21F58A] flex items-center justify-center">
          <Upload className="h-5 w-5" aria-hidden="true" />
        </div>

        <div className="space-y-1">
          <p className="text-sm font-semibold text-[#FFFFFF]">
            {existingDocument
              ? "Substituir ficheiro antes do envio definitivo"
              : isIdentity
                ? "Carregar documento de identificação"
                : "Carregar comprovativo de morada"}
          </p>
          <p className="text-xs text-[#A7B0AA]">
            Formatos suportados: <strong>JPEG, PNG, WebP ou PDF</strong> ·
            Tamanho máximo: <strong>8 MB</strong>.
          </p>
        </div>

        {uploading && (
          <div className="space-y-1.5 max-w-xs mx-auto" role="status">
            <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#21F58A] transition-all duration-200"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
            <p className="text-xs text-[#21F58A] font-medium">
              A validar e encriptar no servidor... {uploadProgress}%
            </p>
          </div>
        )}

        <AuthButton
          type="button"
          variant={existingDocument ? "secondary" : "primary"}
          size="md"
          fullWidth={false}
          loading={uploading}
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          {existingDocument ? "Substituir ficheiro" : "Selecionar ficheiro"}
        </AuthButton>
      </div>
    </div>
  );
}
