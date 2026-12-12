import { Download, FileText, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { getApiAuthToken } from "../utils/apiClient";

interface SecureDocumentPreviewProps {
  src?: string;
  documentName: string;
  documentType: string;
  alt: string;
}

export function SecureDocumentPreview({
  src,
  documentName,
  documentType,
  alt,
}: SecureDocumentPreviewProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [resolvedMime, setResolvedMime] = useState<string>(documentType);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!src) {
      setObjectUrl(null);
      setError(null);
      return;
    }

    if (src.startsWith("data:")) {
      setObjectUrl(src);
      setResolvedMime(documentType);
      setError(null);
      return;
    }

    let cancelled = false;
    let createdUrl: string | null = null;
    setLoading(true);
    setError(null);

    const token = getApiAuthToken();
    const headers: Record<string, string> = {};
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    fetch(src, { credentials: "include", headers })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error("Dokumen tidak dapat dimuat atau akses ditolak.");
        }
        const blob = await res.blob();
        if (cancelled) return;
        createdUrl = URL.createObjectURL(blob);
        setResolvedMime(blob.type || documentType);
        setObjectUrl(createdUrl);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Gagal memuat dokumen.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [src, documentType]);

  if (!src) {
    return (
      <div className="py-6 text-center text-xs text-slate-600">
        Dokumen pendukung terlampir ({documentName}). Data identitas dan keahlian siap diverifikasi.
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-8 text-xs font-medium text-slate-600">
        <Loader2 className="h-4 w-4 animate-spin text-[#0099D6]" />
        <span>Memuat pratinjau dokumen terenkripsi...</span>
      </div>
    );
  }

  if (error || !objectUrl) {
    return (
      <div className="py-6 text-center text-xs text-red-700">
        {error || "Pratinjau dokumen tidak tersedia."}
      </div>
    );
  }

  const isImage =
    resolvedMime.startsWith("image/") || objectUrl.startsWith("data:image/");

  if (isImage) {
    return (
      <div className="space-y-3">
        <img src={objectUrl} alt={alt} className="max-h-64 w-full rounded-xl object-contain" />
        <div className="flex justify-end">
          <a
            href={objectUrl}
            download={documentName}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:border-[#00B4F0]"
          >
            <Download className="h-3.5 w-3.5 text-[#008AC4]" />
            Unduh Dokumen
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3 py-4 text-center text-xs text-slate-700">
      <FileText className="h-8 w-8 text-[#0099D6]" />
      <p className="font-semibold">{documentName}</p>
      <p className="text-[11px] text-slate-500">
        File PDF tersimpan terkompresi di database ({resolvedMime}).
      </p>
      <a
        href={objectUrl}
        download={documentName}
        className="inline-flex items-center gap-1.5 rounded-xl bg-[#00B4F0] px-4 py-2 text-xs font-bold text-slate-950 hover:bg-[#38C9FF]"
      >
        <Download className="h-3.5 w-3.5" />
        Unduh File PDF
      </a>
    </div>
  );
}
