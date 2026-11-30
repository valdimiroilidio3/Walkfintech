/**
 * Client-side image resizer & validator for full-card background uploads.
 * Resizes any PNG/JPEG/WebP file cleanly to standard ISO/IEC 7810 ID-1 card
 * aspect ratio (760x480) and encodes as JPEG/WebP well under the 300 KB server cap.
 */
export async function processCardImageUpload(file: File): Promise<string> {
  const allowedTypes = ["image/png", "image/jpeg", "image/jpg", "image/webp"];
  if (!allowedTypes.includes(file.type)) {
    throw new Error("Formato inválido. Carrega uma imagem PNG, JPEG ou WebP.");
  }

  if (file.size > 10 * 1024 * 1024) {
    throw new Error("A imagem é demasiado pesada (máx. 10 MB antes de otimizar).");
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Não foi possível ler o ficheiro de imagem."));
    reader.readAsDataURL(file);
  });

  // Fallback for non-canvas environments (e.g. jsdom tests)
  if (typeof document === "undefined") {
    if (rawDataUrl.length > 400_000) {
      throw new Error("A imagem excede o limite permitido (300 KB).");
    }
    return rawDataUrl;
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Ficheiro de imagem corrompido ou não suportado."));
    el.src = rawDataUrl;
  });

  const targetW = 760;
  const targetH = 480;
  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    if (rawDataUrl.length > 400_000) {
      throw new Error("A imagem excede o limite permitido (300 KB).");
    }
    return rawDataUrl;
  }

  // Center-crop ("cover") into card aspect ratio
  const srcRatio = img.width / img.height;
  const dstRatio = targetW / targetH;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (srcRatio > dstRatio) {
    sw = img.height * dstRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / dstRatio;
    sy = (img.height - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);

  let quality = 0.84;
  let result = canvas.toDataURL("image/jpeg", quality);
  while (result.length > 360_000 && quality > 0.45) {
    quality -= 0.1;
    result = canvas.toDataURL("image/jpeg", quality);
  }

  if (result.length > 400_000) {
    throw new Error("Não foi possível comprimir a imagem abaixo de 300 KB.");
  }

  return result;
}
