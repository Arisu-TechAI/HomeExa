const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const MAX_PDF_PREVIEW_BYTES = 1_800_000;

export interface PreparedDocumentUpload {
  name: string;
  type: string;
  preview?: string;
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca file dokumen."));
    reader.onload = () => {
      if (typeof reader.result === "string" && reader.result) {
        resolve(reader.result);
      } else {
        reject(new Error("Isi file dokumen kosong."));
      }
    };
    reader.readAsDataURL(file);
  });
}

function compressImageDataUrl(rawDataUrl: string, maxSide = 1280, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onerror = () => reject(new Error("File gambar tidak dapat diproses."));
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const targetW = Math.max(1, Math.round(img.width * scale));
      const targetH = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, targetW, targetH);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.src = rawDataUrl;
  });
}

export async function prepareDocumentUpload(file: File): Promise<PreparedDocumentUpload> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("Ukuran file dokumen maksimal 10 MB.");
  }

  const mimeType = file.type || (file.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "application/octet-stream");
  const isImage = /^image\/(png|jpeg|jpg|webp|gif)$/i.test(mimeType);
  const isPdf = mimeType === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");

  if (!isImage && !isPdf) {
    throw new Error("Format dokumen harus berupa JPG, PNG, WEBP, atau PDF.");
  }

  if (isImage) {
    const rawDataUrl = await readAsDataUrl(file);
    const compressed = await compressImageDataUrl(rawDataUrl);
    return {
      name: file.name,
      type: "image/jpeg",
      preview: compressed.length <= 2_800_000 ? compressed : undefined,
    };
  }

  if (file.size <= MAX_PDF_PREVIEW_BYTES) {
    const pdfDataUrl = await readAsDataUrl(file);
    return {
      name: file.name,
      type: "application/pdf",
      preview: pdfDataUrl.length <= 2_800_000 ? pdfDataUrl : undefined,
    };
  }

  return {
    name: file.name,
    type: "application/pdf",
    preview: undefined,
  };
}

export async function prepareCompressedImageUpload(
  file: File,
  maxBytes = 10 * 1024 * 1024,
): Promise<{ name: string; dataUrl: string }> {
  if (file.size > maxBytes) {
    throw new Error("Ukuran file gambar maksimal 10 MB.");
  }
  const mimeType = file.type || "";
  if (!/^image\/(png|jpeg|jpg|webp|gif)$/i.test(mimeType)) {
    throw new Error("Format foto harus berupa JPG, PNG, WEBP, atau GIF.");
  }
  const rawDataUrl = await readAsDataUrl(file);
  const compressed = await compressImageDataUrl(rawDataUrl, 1200, 0.8);
  if (compressed.length > 1_450_000) {
    const tighter = await compressImageDataUrl(rawDataUrl, 960, 0.68);
    if (tighter.length > 1_450_000) {
      throw new Error("Ukuran foto setelah kompresi masih terlalu besar. Pilih foto lain.");
    }
    return { name: file.name, dataUrl: tighter };
  }
  return { name: file.name, dataUrl: compressed };
}

