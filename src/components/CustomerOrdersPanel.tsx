import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Image as ImageIcon,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Star,
  Trash2,
  Wrench,
  X,
  XCircle,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState, type ChangeEvent } from "react";
import type {
  BookingOrder,
  OrderNotification,
  OrderStatus,
  ProviderProfile,
} from "../types/marketplace";
import { apiRequest } from "../utils/apiClient";
import { prepareCompressedImageUpload } from "../utils/fileUpload";
import { formatIDR, getOrderStatusLabel } from "../utils/marketplaceRules";
import { SafeImage } from "./SafeImage";

interface CustomerOrdersPanelProps {
  orders: BookingOrder[];
  providers: ProviderProfile[];
  notifications: OrderNotification[];
  authToken?: string | null;
  onRefresh: () => Promise<void>;
}

const PROGRESS_STEPS: Array<{
  key: "waiting_provider" | "accepted" | "in_progress" | "completed";
  label: string;
  icon: typeof Clock;
}> = [
  { key: "waiting_provider", label: "Menunggu Konfirmasi", icon: Clock },
  { key: "accepted", label: "Diterima Provider", icon: CheckCircle2 },
  { key: "in_progress", label: "Sedang Dikerjakan", icon: Wrench },
  { key: "completed", label: "Layanan Selesai", icon: ShieldCheck },
];

function getProgressStepIndex(status: OrderStatus): number {
  if (status === "waiting_provider") return 0;
  if (status === "accepted") return 1;
  if (status === "in_progress") return 2;
  if (status === "completed") return 3;
  return -1;
}

export function CustomerOrdersPanel({
  orders,
  providers,
  notifications,
  authToken,
  onRefresh,
}: CustomerOrdersPanelProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reassignChoice, setReassignChoice] = useState<Record<string, string>>({});
  const [reviewDraft, setReviewDraft] = useState<
    Record<string, { rating: number; comment: string; photoUrl?: string; photoName?: string }>
  >({});
  const [zoomedImage, setZoomedImage] = useState<{ src: string; title: string; subtitle?: string } | null>(
    null,
  );

  const approvedProviders = providers.filter((p) => p.verificationStatus === "approved");

  const handleRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    setError(null);
    const minSpinDelay = new Promise<void>((resolve) => window.setTimeout(resolve, 450));
    try {
      await Promise.all([onRefresh(), minSpinDelay]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui status pesanan.");
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleRetryPayment = async (orderId: string, simulateFailure = false) => {
    setBusyId(orderId);
    setError(null);
    try {
      await apiRequest(`/api/bookings/${orderId}/pay`, {
        method: "POST",
        token: authToken,
        body: { simulateFailure },
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses pembayaran.");
    } finally {
      setBusyId(null);
    }
  };

  const handleReassign = async (orderId: string, currentProviderId: string) => {
    const fallbackProvider = approvedProviders.find((p) => p.id !== currentProviderId);
    const chosenId = reassignChoice[orderId] ?? fallbackProvider?.id;
    if (!chosenId) {
      setError("Belum ada penyedia jasa pengganti yang tersedia.");
      return;
    }
    setBusyId(orderId);
    setError(null);
    try {
      await apiRequest(`/api/bookings/${orderId}/reassign`, {
        method: "POST",
        token: authToken,
        body: { providerId: chosenId },
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memilih penyedia lain.");
    } finally {
      setBusyId(null);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    setBusyId(orderId);
    setError(null);
    try {
      await apiRequest(`/api/bookings/${orderId}/cancel`, {
        method: "PATCH",
        token: authToken,
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membatalkan pesanan.");
    } finally {
      setBusyId(null);
    }
  };

  const handleReviewPhotoChange = async (
    orderId: string,
    e: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const prepared = await prepareCompressedImageUpload(file);
      setReviewDraft((prev) => {
        const current = prev[orderId] ?? { rating: 5, comment: "" };
        return {
          ...prev,
          [orderId]: {
            ...current,
            photoUrl: prepared.dataUrl,
            photoName: prepared.name,
          },
        };
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses foto dokumentasi ulasan.");
    } finally {
      e.target.value = "";
    }
  };

  const handleSubmitReview = async (orderId: string) => {
    const draft = reviewDraft[orderId] ?? { rating: 5, comment: "" };
    setBusyId(orderId);
    setError(null);
    try {
      await apiRequest(`/api/bookings/${orderId}/review`, {
        method: "POST",
        token: authToken,
        body: {
          rating: draft.rating,
          comment: draft.comment || "Pekerjaan rapi, ramah, dan tepat waktu.",
          photoUrl: draft.photoUrl,
        },
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan ulasan.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-2xl font-bold text-slate-950">Pesanan &amp; Riwayat Layanan</h2>
          <p className="mt-1 text-sm text-slate-600">
            Pantau progres pengerjaan penyedia jasa, lihat dokumentasi hasil kerja, dan berikan
            penilaian layanan.
          </p>
        </div>
        <button
          type="button"
          disabled={isRefreshing}
          aria-busy={isRefreshing}
          onClick={() => void handleRefresh()}
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition-all duration-200 ease-out ${
            isRefreshing
              ? "cursor-wait border-[#00B4F0] bg-[#F2FBFF] text-slate-900"
              : "border-slate-200 bg-white text-slate-700 hover:border-[#00B4F0]"
          }`}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin text-[#008AC4]" : ""}`} />
          <span>{isRefreshing ? "Memperbarui..." : "Perbarui Status"}</span>
        </button>
      </div>

      {notifications.length > 0 && (
        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {notifications.slice(0, 4).map((notif) => (
            <div
              key={notif.id}
              className="rounded-2xl border border-[#6cddff]/60 bg-[#F2FBFF] p-3.5 text-xs text-slate-800"
            >
              <p className="font-bold text-slate-950">{notif.title}</p>
              <p className="mt-0.5 text-slate-600">{notif.message}</p>
            </div>
          ))}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {orders.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-slate-200 bg-white p-10 text-center">
          <Clock className="mx-auto h-10 w-10 text-[#0099D6]" />
          <h3 className="mt-3 text-base font-bold text-slate-950">Belum Ada Pesanan</h3>
          <p className="mt-1 text-sm text-slate-600">
            Pilih kategori layanan di katalog utama untuk membuat pemesanan pertama Anda.
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-5">
          {orders.map((order) => {
            const draft = reviewDraft[order.id] ?? { rating: 5, comment: "" };
            const alternativeProviders = approvedProviders.filter(
              (p) => p.id !== order.providerId,
            );
            const activeStepIndex = getProgressStepIndex(order.status);

            return (
              <article
                key={order.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-bold text-slate-800 tabular-nums">
                        {order.id}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{order.bookingDate}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {order.timeSlot} ({order.timePeriod})
                      </span>
                    </div>
                    <h3 className="mt-1 text-lg font-bold text-slate-950">{order.serviceName}</h3>
                    <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm text-slate-600">
                      <span>
                        Penyedia: <span className="font-semibold text-slate-900">{order.providerName}</span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-[#008AC4]" />
                        {order.address}
                      </span>
                    </p>
                    {order.notes && (
                      <p className="mt-1 text-xs text-slate-500">Catatan Anda: {order.notes}</p>
                    )}
                  </div>
                  <div className="text-right">
                    <span className="block text-xs font-bold text-[#008AC4]">
                      {getOrderStatusLabel(order.status)}
                    </span>
                    <span className="mt-1 block text-lg font-extrabold text-slate-950 tabular-nums">
                      {formatIDR(order.totalAmount)}
                    </span>
                  </div>
                </div>

                {/* Live Service Progress Tracker */}
                {activeStepIndex >= 0 && (
                  <div className="mt-4 rounded-2xl border border-slate-200/80 bg-[#F8FCFF] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-900">Progres Pengerjaan Layanan</p>
                      <span className="text-[11px] font-semibold text-[#008AC4] tabular-nums">
                        Tahap {activeStepIndex + 1} dari {PROGRESS_STEPS.length}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {PROGRESS_STEPS.map((stepItem, idx) => {
                        const StepIcon = stepItem.icon;
                        const isDone = idx <= activeStepIndex;
                        const isCurrent = idx === activeStepIndex;
                        return (
                          <div
                            key={stepItem.key}
                            className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 transition-colors ${
                              isCurrent
                                ? "border-[#00b4f0] bg-[#ECF9FF] text-slate-950"
                                : isDone
                                  ? "border-emerald-200 bg-emerald-50/70 text-emerald-950"
                                  : "border-slate-200/80 bg-white text-slate-400"
                            }`}
                          >
                            <span
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                                isCurrent
                                  ? "bg-[#00b4f0] text-[#020618]"
                                  : isDone
                                    ? "bg-emerald-600 text-white"
                                    : "bg-slate-100 text-slate-400"
                              }`}
                            >
                              <StepIcon className="h-3.5 w-3.5" />
                            </span>
                            <span className="text-[11px] font-bold leading-tight">
                              {stepItem.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Provider Work Completion Documentation */}
                {order.completionProofUrl && (
                  <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                      <button
                        type="button"
                        onClick={() =>
                          setZoomedImage({
                            src: order.completionProofUrl!,
                            title: `Dokumentasi Pengerjaan · ${order.serviceName}`,
                            subtitle: `Oleh ${order.providerName}${
                              order.completionNote ? ` — ${order.completionNote}` : ""
                            }`,
                          })
                        }
                        className="group relative h-28 w-full shrink-0 overflow-hidden rounded-xl border border-emerald-200 bg-white sm:w-40"
                      >
                        <SafeImage
                          src={order.completionProofUrl}
                          alt={`Bukti pengerjaan ${order.serviceName}`}
                          fallbackTitle={order.serviceName}
                          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                        />
                      </button>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                          <Camera className="h-4 w-4 text-emerald-700" />
                          <span>Bukti Dokumentasi Hasil Kerja Provider</span>
                        </div>
                        <p className="text-xs leading-relaxed text-slate-700">
                          {order.completionNote ||
                            `Dokumentasi penyelesaian tugas oleh ${order.providerName}.`}
                        </p>
                        {order.completedAt && (
                          <p className="text-[11px] text-slate-500 tabular-nums">
                            Diselesaikan pada{" "}
                            {new Date(order.completedAt).toLocaleString("id-ID", {
                              dateStyle: "medium",
                              timeStyle: "short",
                            })}
                          </p>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setZoomedImage({
                              src: order.completionProofUrl!,
                              title: `Dokumentasi Pengerjaan · ${order.serviceName}`,
                              subtitle: `Oleh ${order.providerName}${
                                order.completionNote ? ` — ${order.completionNote}` : ""
                              }`,
                            })
                          }
                          className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-[#008AC4] hover:underline"
                        >
                          <ImageIcon className="h-3.5 w-3.5" />
                          <span>Lihat Foto Penuh</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Branch: Payment Pending or Failed -> Ulangi Pembayaran */}
                {(order.status === "pending_payment" || order.status === "payment_failed") && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5">
                    <div className="flex items-center gap-2 text-xs font-medium text-amber-900">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                      <span>
                        {order.status === "payment_failed"
                          ? "Pembayaran sebelumnya gagal. Silakan ulangi pembayaran."
                          : "Pesanan menunggu penyelesaian pembayaran."}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => void handleCancelOrder(order.id)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Batalkan
                      </button>
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => void handleRetryPayment(order.id, false)}
                        className="rounded-lg bg-[#00B4F0] px-4 py-2 text-xs font-bold text-slate-950 hover:bg-[#38C9FF]"
                      >
                        Ulangi Pembayaran
                      </button>
                    </div>
                  </div>
                )}

                {/* Branch: Rejected by Provider -> Pilih Penyedia Lain / Batalkan Pesanan */}
                {order.status === "rejected_by_provider" && (
                  <div className="mt-4 space-y-3 rounded-xl border border-red-200 bg-red-50 p-4">
                    <div className="flex items-start gap-2 text-xs text-red-900">
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                      <div>
                        <p className="font-bold">Pesanan Ditolak Penyedia Jasa</p>
                        <p className="mt-0.5">
                          Alasan: {order.rejectionReason || "Penyedia berhalangan pada jadwal ini."}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {alternativeProviders.length > 0 && (
                        <>
                          <select
                            aria-label={`Pilih penyedia pengganti untuk ${order.id}`}
                            value={reassignChoice[order.id] ?? alternativeProviders[0].id}
                            onChange={(e) =>
                              setReassignChoice((prev) => ({
                                ...prev,
                                [order.id]: e.target.value,
                              }))
                            }
                            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800"
                          >
                            {alternativeProviders.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.displayName} ({p.rating} ★)
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={busyId === order.id}
                            onClick={() => void handleReassign(order.id, order.providerId)}
                            className="rounded-lg bg-[#00B4F0] px-4 py-2 text-xs font-bold text-slate-950 hover:bg-[#38C9FF]"
                          >
                            Pilih Penyedia Lain
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => void handleCancelOrder(order.id)}
                        className="rounded-lg border border-red-300 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                      >
                        Batalkan Pesanan
                      </button>
                    </div>
                  </div>
                )}

                {/* Branch: Layanan Selesai -> Beri Penilaian (Bintang, Deskripsi, Dokumentasi Opsional) */}
                {order.status === "completed" && !order.ratingGiven && (
                  <div className="mt-4 space-y-3 rounded-2xl border border-[#6cddff] bg-[#F2FBFF] p-4">
                    <div>
                      <p className="text-xs font-bold text-slate-950">
                        Layanan Selesai — Beri Rating &amp; Ulasan untuk {order.providerName}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-600">
                        Penilaian Anda akan memperbarui skor rating penyedia jasa secara langsung.
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          aria-label={`Beri ${star} bintang`}
                          onClick={() =>
                            setReviewDraft((prev) => ({
                              ...prev,
                              [order.id]: { ...draft, rating: star },
                            }))
                          }
                          className="rounded-lg p-1 transition-transform hover:scale-110"
                        >
                          <Star
                            className={`h-6 w-6 ${
                              star <= draft.rating
                                ? "fill-amber-400 text-amber-400"
                                : "text-slate-300"
                            }`}
                          />
                        </button>
                      ))}
                      <span className="ml-2 text-xs font-bold text-slate-700 tabular-nums">
                        {draft.rating} / 5 Bintang
                      </span>
                    </div>

                    <textarea
                      rows={2}
                      value={draft.comment}
                      onChange={(e) =>
                        setReviewDraft((prev) => ({
                          ...prev,
                          [order.id]: { ...draft, comment: e.target.value },
                        }))
                      }
                      placeholder="Ceritakan pengalaman Anda menggunakan layanan ini (kerapian, ketepatan waktu, hasil kerja)..."
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-900 focus:border-[#00B4F0] focus:outline-none"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <label
                          htmlFor={`review-photo-${order.id}`}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#00b4f0]/60 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 transition-colors hover:bg-[#ECF9FF]"
                        >
                          <Camera className="h-3.5 w-3.5 text-[#008AC4]" />
                          <span>
                            {draft.photoUrl ? "Ganti Foto (Opsional)" : "Tambah Foto Dokumentasi (Opsional)"}
                          </span>
                          <input
                            id={`review-photo-${order.id}`}
                            type="file"
                            accept="image/*"
                            onChange={(e) => void handleReviewPhotoChange(order.id, e)}
                            className="sr-only"
                          />
                        </label>

                        {draft.photoUrl && (
                          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-1.5">
                            <div className="h-9 w-12 overflow-hidden rounded-lg bg-slate-100">
                              <SafeImage
                                src={draft.photoUrl}
                                alt="Preview foto ulasan"
                                className="h-full w-full object-cover"
                              />
                            </div>
                            <button
                              type="button"
                              aria-label="Hapus foto dokumentasi ulasan"
                              onClick={() =>
                                setReviewDraft((prev) => ({
                                  ...prev,
                                  [order.id]: { ...draft, photoUrl: undefined, photoName: undefined },
                                }))
                              }
                              className="flex h-7 w-7 items-center justify-center rounded-lg text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => void handleSubmitReview(order.id)}
                        className="rounded-xl bg-[#00B4F0] px-5 py-2.5 text-xs font-bold text-slate-950 transition-colors hover:bg-[#38C9FF] disabled:opacity-60"
                      >
                        {busyId === order.id ? "Menyimpan..." : "Kirim Penilaian"}
                      </button>
                    </div>
                  </div>
                )}

                {order.status === "completed" && order.ratingGiven && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3.5 text-xs text-emerald-900">
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <div>
                        <p className="font-bold">
                          Penilaian Anda terkirim ({order.ratingGiven} ★)
                        </p>
                        <p className="mt-0.5 text-slate-700">&ldquo;{order.reviewComment}&rdquo;</p>
                      </div>
                    </div>
                    {order.reviewPhotoUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setZoomedImage({
                            src: order.reviewPhotoUrl!,
                            title: `Foto Ulasan Pelanggan · ${order.serviceName}`,
                            subtitle: order.reviewComment,
                          })
                        }
                        className="h-14 w-20 overflow-hidden rounded-lg border border-emerald-200 bg-white"
                      >
                        <SafeImage
                          src={order.reviewPhotoUrl}
                          alt={`Foto ulasan ${order.id}`}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Photo Zoom Lightbox */}
      <AnimatePresence>
        {zoomedImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
            onClick={(e) => {
              if (e.target === e.currentTarget) setZoomedImage(null);
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-2xl overflow-hidden rounded-3xl bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-extrabold text-slate-950">
                    {zoomedImage.title}
                  </h3>
                  {zoomedImage.subtitle && (
                    <p className="truncate text-xs text-slate-600">{zoomedImage.subtitle}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setZoomedImage(null)}
                  aria-label="Tutup foto"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex max-h-[70vh] items-center justify-center bg-slate-950">
                <SafeImage
                  src={zoomedImage.src}
                  alt={zoomedImage.title}
                  className="max-h-[70vh] w-auto max-w-full object-contain"
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
