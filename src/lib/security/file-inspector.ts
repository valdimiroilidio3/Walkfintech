import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { getSessionSigningSecret } from "./crypto";
import type { KycDocumentKind } from "../types";

export const KYC_MAX_FILE_BYTES = 8 * 1024 * 1024; // 8 MB
export const KYC_MIN_FILE_BYTES = 100; // Reject empty / trivial payloads

export type InspectedMimeType =
  | "image/jpeg"
  | "image/png"
  | "image/webp"
  | "application/pdf";

export class FileSecurityError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode = 400
  ) {
    super(message);
    this.name = "FileSecurityError";
  }
}

/**
 * Inspects raw file magic bytes on the server (never trusting client filename or MIME header alone).
 * Explicitly rejects executables, scripts, SVG/HTML, archives, and unsupported binaries.
 */
export function inspectKycFileBytes(
  buffer: Buffer,
  kind: KycDocumentKind
): { detectedMime: InspectedMimeType; sha256Hex: string } {
  if (buffer.length < KYC_MIN_FILE_BYTES) {
    throw new FileSecurityError(
      "file_too_small",
      "O ficheiro enviado está vazio ou corrompido.",
      400
    );
  }

  if (buffer.length > KYC_MAX_FILE_BYTES) {
    throw new FileSecurityError(
      "file_too_large",
      "O ficheiro excede o limite máximo de 8 MB.",
      413
    );
  }

  // Reject executable / archive headers explicitly (PE MZ, ELF, ZIP/DOCX/JAR PK, Mach-O)
  if (
    (buffer[0] === 0x4d && buffer[1] === 0x5a) || // MZ (PE/EXE)
    (buffer[0] === 0x7f &&
      buffer[1] === 0x45 &&
      buffer[2] === 0x4c &&
      buffer[3] === 0x46) || // ELF
    (buffer[0] === 0x50 && buffer[1] === 0x4b) // PK (ZIP/JAR)
  ) {
    throw new FileSecurityError(
      "malicious_file_blocked",
      "Tipo de ficheiro não permitido por motivos de segurança.",
      400
    );
  }

  // Scan leading slice for HTML/SVG/Script injection payloads
  const headText = buffer
    .subarray(0, Math.min(2048, buffer.length))
    .toString("latin1")
    .toLowerCase();
  if (
    headText.includes("<script") ||
    headText.includes("<svg") ||
    headText.includes("<!doctype html") ||
    headText.includes("<html")
  ) {
    throw new FileSecurityError(
      "malicious_file_blocked",
      "Conteúdo HTML/SVG ou script não é aceite em documentos de identidade.",
      400
    );
  }

  let detectedMime: InspectedMimeType | null = null;

  // JPEG: FF D8 FF
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    detectedMime = "image/jpeg";
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  else if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    detectedMime = "image/png";
  }
  // WebP: RIFF....WEBP
  else if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    detectedMime = "image/webp";
  }
  // PDF: %PDF-
  else if (
    buffer.length >= 5 &&
    buffer.subarray(0, 5).toString("ascii") === "%PDF-"
  ) {
    // Reject PDFs containing embedded JavaScript actions
    const pdfScan = buffer
      .subarray(0, Math.min(65536, buffer.length))
      .toString("latin1");
    if (/\/JavaScript\b|\/JS\b|\/Launch\b/i.test(pdfScan)) {
      throw new FileSecurityError(
        "malicious_pdf_blocked",
        "O ficheiro PDF contém ações ativas não permitidas.",
        400
      );
    }
    detectedMime = "application/pdf";
  }

  if (!detectedMime) {
    throw new FileSecurityError(
      "unsupported_file_type",
      "Formato não suportado. Envia apenas JPEG, PNG, WebP ou PDF válido.",
      400
    );
  }

  if (kind === "selfie" && detectedMime === "application/pdf") {
    throw new FileSecurityError(
      "selfie_image_required",
      "A captura facial aceita apenas imagens JPEG, PNG ou WebP.",
      400
    );
  }

  const sha256Hex = crypto.createHash("sha256").update(buffer).digest("hex");
  return { detectedMime, sha256Hex };
}

export function sanitizeOriginalFilename(rawName: string | undefined | null): string {
  const base = path.basename((rawName || "documento").trim());
  const cleaned = base
    .replace(/[^a-zA-Z0-9._\-\s]/g, "_")
    .replace(/\s+/g, "_")
    .slice(0, 120);
  return cleaned.length > 0 ? cleaned : "documento";
}

/**
 * Resolves the PRIVATE KYC storage directory strictly OUTSIDE `public/`.
 */
export function resolvePrivateKycStorageRoot(): string {
  const configured = process.env.WALK_KYC_STORAGE_DIR?.trim();
  if (configured) {
    const resolved = path.isAbsolute(configured)
      ? configured
      : path.join(/*turbopackIgnore: true*/ process.cwd(), configured);
    if (resolved.includes(`${path.sep}public${path.sep}`) || resolved.endsWith(`${path.sep}public`)) {
      throw new Error("WALK_KYC_STORAGE_DIR nunca pode apontar para a pasta public/.");
    }
    return resolved;
  }

  if (process.env.VERCEL === "1" || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join("/tmp", "walk-private-kyc");
  }

  return path.join(process.cwd(), ".data", "private-kyc");
}

function deriveStorageEncryptionKey(): Buffer {
  const raw =
    process.env.WALK_KYC_ENCRYPTION_KEY?.trim() || getSessionSigningSecret();
  return crypto
    .createHash("sha256")
    .update(`walk-kyc-storage-v1:${raw}`)
    .digest();
}

/**
 * Encrypts a verified KYC document buffer with AES-256-GCM and writes it to
 * private server-side storage outside `public/`.
 */
export function writeEncryptedPrivateFile(params: {
  userId: string;
  storedFilename: string;
  plaintext: Buffer;
}): void {
  const root = resolvePrivateKycStorageRoot();
  const safeUserDir = params.userId.replace(/[^a-zA-Z0-9_-]/g, "");
  const safeFile = path.basename(params.storedFilename);
  const targetDir = path.join(/*turbopackIgnore: true*/ root, safeUserDir);
  fs.mkdirSync(targetDir, { recursive: true, mode: 0o700 });

  const key = deriveStorageEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(params.plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();

  // Format: 12-byte IV + 16-byte GCM authTag + ciphertext
  const blob = Buffer.concat([iv, tag, encrypted]);
  fs.writeFileSync(path.join(/*turbopackIgnore: true*/ targetDir, safeFile), blob, { mode: 0o600 });
}

export function readEncryptedPrivateFile(params: {
  userId: string;
  storedFilename: string;
}): Buffer | null {
  const root = resolvePrivateKycStorageRoot();
  const safeUserDir = params.userId.replace(/[^a-zA-Z0-9_-]/g, "");
  const safeFile = path.basename(params.storedFilename);
  const fullPath = path.join(/*turbopackIgnore: true*/ root, safeUserDir, safeFile);

  if (!fs.existsSync(/*turbopackIgnore: true*/ fullPath)) return null;
  const blob = fs.readFileSync(/*turbopackIgnore: true*/ fullPath);
  if (blob.length < 28) return null;

  const key = deriveStorageEncryptionKey();
  const iv = blob.subarray(0, 12);
  const tag = blob.subarray(12, 28);
  const ciphertext = blob.subarray(28);

  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

export function deleteEncryptedPrivateFile(params: {
  userId: string;
  storedFilename: string;
}): void {
  const root = resolvePrivateKycStorageRoot();
  const safeUserDir = params.userId.replace(/[^a-zA-Z0-9_-]/g, "");
  const safeFile = path.basename(params.storedFilename);
  const fullPath = path.join(/*turbopackIgnore: true*/ root, safeUserDir, safeFile);
  try {
    if (fs.existsSync(/*turbopackIgnore: true*/ fullPath)) {
      fs.unlinkSync(fullPath);
    }
  } catch {
    // ignore cleanup errors if already removed
  }
}
