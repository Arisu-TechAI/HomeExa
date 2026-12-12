import { Bot, Send, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState, type FormEvent } from "react";
import { APP_CONFIG } from "../../appConfig.js";
import { apiRequest } from "../utils/apiClient";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
}

interface AiConsultantDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectServiceByName?: (serviceName: string) => void;
}

const SUGGESTED_PROMPTS = [
  "Apartemen saya berdebu dan kaca balkon kotor, layanan apa yang cocok?",
  "AC kamar kurang dingin, berapa estimasi biayanya?",
  "Saya butuh jasa setrika baju dan kebersihan ruang tamu sekaligus.",
];

export function AiConsultantDrawer({ isOpen, onClose }: AiConsultantDrawerProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: `Halo! Saya Konsultan Layanan ${APP_CONFIG.brandName}. Ceritakan kebutuhan perawatan rumah Anda, saya bantu rekomendasikan layanan dan estimasi tarif terbaik.`,
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendMessage = async (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: clean,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setError(null);
    setLoading(true);

    try {
      const res = await apiRequest<{ reply: string }>("/api/recommendation", {
        method: "POST",
        body: {
          message: clean,
          history: nextHistory.map((m) => ({ role: m.role, text: m.text })),
        },
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: res.reply,
        },
      ]);
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : "";
      const safeMessage =
        rawMessage && !rawMessage.includes("{") && rawMessage.length < 180
          ? rawMessage
          : "Konsultan AI sedang sibuk sementara waktu. Silakan coba kirim ulang beberapa detik lagi.";
      setError(safeMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="ai-consultant-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ai-drawer-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, x: 48 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 48 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="flex h-full w-full max-w-md flex-col bg-[#fcfdff] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-950 px-5 py-4 text-white">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#6cddff]/20 text-[#6cddff]">
                  <Bot className="h-5 w-5" />
                </div>
                <div>
                  <h2 id="ai-drawer-title" className="text-base font-bold">
                    Konsultan {APP_CONFIG.brandName}
                  </h2>
                  <p className="text-xs text-slate-300">Rekomendasi layanan rumah tangga</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup konsultan layanan"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div data-lenis-prevent className="flex-1 space-y-4 overflow-y-auto p-5">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] whitespace-pre-line rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      msg.role === "user"
                        ? "bg-[#00B4F0] font-medium text-slate-950"
                        : "border border-slate-200 bg-white text-slate-800 shadow-xs"
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex justify-start">
                  <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500">
                    Sedang menyiapkan rekomendasi...
                  </div>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800"
                >
                  {error}
                </div>
              )}

              {messages.length <= 2 && (
                <div className="space-y-2 pt-2">
                  <p className="text-xs font-semibold text-slate-500">Pertanyaan populer:</p>
                  <div className="flex flex-col gap-2">
                    {SUGGESTED_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void sendMessage(prompt)}
                        className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 transition-colors hover:border-[#00B4F0] hover:bg-[#F2FBFF]"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <form onSubmit={handleSubmit} className="border-t border-slate-100 bg-white p-4">
              <div className="flex items-center gap-2">
                <label htmlFor="ai-input" className="sr-only">
                  Tulis kebutuhan layanan rumah Anda
                </label>
                <input
                  id="ai-input"
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Tulis kebutuhan rumah Anda..."
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#00B4F0] focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  aria-label="Kirim pesan"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#00B4F0] text-slate-950 transition-colors hover:bg-[#38C9FF] disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
