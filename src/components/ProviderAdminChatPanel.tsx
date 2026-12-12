import { Lock, MessageSquare, Send, ShieldCheck, UserCheck, X } from "lucide-react";
import { motion } from "motion/react";
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import type { ProviderAdminMessage, ProviderVerificationStatus } from "../types/marketplace";
import { apiRequest } from "../utils/apiClient";
import { formatIDR, validateProviderChatMessage } from "../utils/marketplaceRules";

interface ChatProviderMeta {
  id: string;
  displayName: string;
  specialty: string;
  verificationStatus: ProviderVerificationStatus;
  documentName: string;
  hourlyRate: number;
  serviceArea: string;
}

interface ProviderChatPayload {
  provider: ChatProviderMeta;
  messages: ProviderAdminMessage[];
}

interface ProviderAdminChatPanelProps {
  authToken: string;
  providerId: string;
  viewerRole: "admin" | "provider";
  variant?: "modal" | "inline";
  onClose?: () => void;
  onMessageSent?: () => void;
}

function getVerificationBadge(status: ProviderVerificationStatus) {
  if (status === "approved") {
    return {
      label: "Sudah Aktif",
      classes: "bg-emerald-50 text-emerald-800 border-emerald-200",
    };
  }
  if (status === "rejected") {
    return {
      label: "Ditolak / Perlu Revisi",
      classes: "bg-red-50 text-red-700 border-red-200",
    };
  }
  return {
    label: "Baru Mendaftar · Belum Diverifikasi",
    classes: "bg-amber-50 text-amber-800 border-amber-200",
  };
}

function formatMessageTime(iso: string) {
  try {
    return new Date(iso).toLocaleString("id-ID", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function ProviderAdminChatPanel({
  authToken,
  providerId,
  viewerRole,
  variant = "modal",
  onClose,
  onMessageSent,
}: ProviderAdminChatPanelProps) {
  const [providerMeta, setProviderMeta] = useState<ChatProviderMeta | null>(null);
  const [messages, setMessages] = useState<ProviderAdminMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadChat = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await apiRequest<ProviderChatPayload>(`/api/provider-chats/${providerId}`, {
          token: authToken,
        });
        setProviderMeta(res.provider);
        setMessages(res.messages);
        setError(null);
      } catch (err) {
        if (!silent) {
          setError(err instanceof Error ? err.message : "Gagal memuat percakapan pribadi.");
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [authToken, providerId],
  );

  useEffect(() => {
    void loadChat(false);
    const interval = window.setInterval(() => {
      void loadChat(true);
    }, 3500);
    return () => window.clearInterval(interval);
  }, [loadChat]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const submitMessage = async () => {
    const validationErr = validateProviderChatMessage(draft);
    if (validationErr) {
      setError(validationErr);
      return;
    }

    setSending(true);
    setError(null);
    try {
      const res = await apiRequest<{ message: ProviderAdminMessage }>(
        `/api/provider-chats/${providerId}`,
        {
          method: "POST",
          token: authToken,
          body: { message: draft },
        },
      );
      setMessages((prev) => [...prev, res.message]);
      setDraft("");
      onMessageSent?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim pesan.");
    } finally {
      setSending(false);
    }
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitMessage();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void submitMessage();
    }
  };

  const badge = providerMeta ? getVerificationBadge(providerMeta.verificationStatus) : null;

  const panelBody = (
    <div
      className={`flex flex-col overflow-hidden bg-white ${
        variant === "modal"
          ? "h-[min(84vh,640px)] w-full max-w-2xl rounded-3xl shadow-2xl"
          : "h-[540px] w-full rounded-2xl border border-slate-200 shadow-xs"
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-[#F8FCFF] px-5 py-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#008AC4]">
              <Lock className="h-3.5 w-3.5" />
              Chat Pribadi Pengajuan Layanan & Jasa
            </span>
            {badge && (
              <span
                className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold ${badge.classes}`}
              >
                {badge.label}
              </span>
            )}
          </div>
          <h3 className="mt-1 truncate text-base font-bold text-slate-950">
            {viewerRole === "admin"
              ? providerMeta?.displayName ?? "Memuat penyedia..."
              : "Admin Verifikasi HomeExa"}
          </h3>
          {providerMeta && (
            <p className="mt-0.5 truncate text-xs text-slate-600">
              {providerMeta.specialty} · Tarif {formatIDR(providerMeta.hourlyRate)}/jam · Dokumen:{" "}
              <span className="font-mono">{providerMeta.documentName}</span>
            </p>
          )}
        </div>
        {variant === "modal" && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup chat pribadi"
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition-colors hover:border-[#00B4F0] hover:text-slate-950"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Messages */}
      <div
        data-lenis-prevent
        className="flex-1 space-y-3 overflow-y-auto bg-[#FAF8F5] px-5 py-4"
      >
        {loading ? (
          <div className="flex h-full items-center justify-center text-xs text-slate-500">
            Memuat riwayat pesan pribadi...
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-4 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E6F8FF] text-[#008AC4]">
              <MessageSquare className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-bold text-slate-900">Belum ada pesan pribadi</p>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-600">
              {viewerRole === "admin"
                ? "Mulai percakapan pribadi untuk menanyakan kelengkapan dokumen, keahlian layanan, atau tarif penyedia jasa ini."
                : "Gunakan chat pribadi ini untuk berkonsultasi langsung dengan Admin terkait pengajuan akun dan layanan Anda."}
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isOwn = msg.senderRole === viewerRole;
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isOwn ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed shadow-xs ${
                    isOwn
                      ? "rounded-br-sm bg-[#00b4f0] text-[#020618]"
                      : "rounded-bl-sm border border-slate-200 bg-white text-slate-800"
                  }`}
                >
                  <div
                    className={`mb-1 flex items-center gap-1.5 text-[11px] font-bold ${
                      isOwn ? "text-[#020618]/80" : "text-[#008AC4]"
                    }`}
                  >
                    {msg.senderRole === "admin" ? (
                      <ShieldCheck className="h-3 w-3" />
                    ) : (
                      <UserCheck className="h-3 w-3" />
                    )}
                    <span>{msg.senderName}</span>
                  </div>
                  <p className="whitespace-pre-wrap break-words">{msg.message}</p>
                </div>
                <span className="mt-1 px-1 text-[10px] text-slate-400 tabular-nums">
                  {formatMessageTime(msg.createdAt)}
                </span>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <form onSubmit={handleFormSubmit} className="border-t border-slate-200 bg-white p-4">
        {error && (
          <div
            role="alert"
            className="mb-2.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
          >
            {error}
          </div>
        )}
        <div className="flex items-end gap-2">
          <textarea
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              viewerRole === "admin"
                ? "Tulis pesan pribadi terkait pengajuan provider & layanan..."
                : "Tulis pesan pribadi ke Admin terkait pengajuan layanan Anda..."
            }
            className="flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#00B4F0] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || draft.trim().length === 0}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#00b4f0] px-4 py-3 text-xs font-bold text-[#020618] transition-all duration-200 ease-out hover:bg-[#38C9FF] active:scale-95 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{sending ? "Mengirim..." : "Kirim"}</span>
          </button>
        </div>
      </form>
    </div>
  );

  if (variant === "inline") {
    return panelBody;
  }

  return (
    <motion.div
      key={`provider-chat-overlay-${providerId}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Chat Pribadi Pengajuan Provider"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 14, scale: 0.96 }}
        transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-2xl"
      >
        {panelBody}
      </motion.div>
    </motion.div>
  );
}
