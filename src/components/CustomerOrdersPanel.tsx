import { AlertTriangle, CheckCircle2, Clock, RefreshCw, Star, XCircle } from "lucide-react";
import { useState } from "react";
import type { BookingOrder, OrderNotification, ProviderProfile } from "../types/marketplace";
import { apiRequest } from "../utils/apiClient";
import { formatIDR, getOrderStatusLabel } from "../utils/marketplaceRules";

interface CustomerOrdersPanelProps {
  orders: BookingOrder[];
  providers: ProviderProfile[];
  notifications: OrderNotification[];
  authToken: string;
  onRefresh: () => Promise<void>;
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
    Record<string, { rating: number; comment: string }>
  >({});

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
          <h2 className="text-2xl font-bold text-slate-950">Pesanan & Riwayat Layanan</h2>
          <p className="mt-1 text-sm text-slate-600">
            Pantau status pembayaran, konfirmasi penyedia jasa, dan berikan penilaian layanan.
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
        <div className="mt-6 space-y-4">
          {orders.map((order) => {
            const draft = reviewDraft[order.id] ?? { rating: 5, comment: "" };
            const alternativeProviders = approvedProviders.filter(
              (p) => p.id !== order.providerId,
            );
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
                    <p className="text-sm text-slate-600">
                      Penyedia: <span className="font-semibold">{order.providerName}</span> ·{" "}
                      {order.address}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="block text-xs font-semibold text-slate-500">
                      {getOrderStatusLabel(order.status)}
                    </span>
                    <span className="mt-1 block text-lg font-extrabold text-slate-950 tabular-nums">
                      {formatIDR(order.totalAmount)}
                    </span>
                  </div>
                </div>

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

                {/* Branch: Layanan Selesai -> Beri Penilaian -> SELESAI */}
                {order.status === "completed" && !order.ratingGiven && (
                  <div className="mt-4 space-y-3 rounded-xl border border-[#6cddff] bg-[#F2FBFF] p-4">
                    <p className="text-xs font-bold text-slate-950">
                      Layanan Selesai — Beri Penilaian untuk {order.providerName}
                    </p>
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
                          className="p-1"
                        >
                          <Star
                            className={`h-5 w-5 ${
                              star <= draft.rating
                                ? "fill-amber-400 text-amber-400"
                                : "text-slate-300"
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        value={draft.comment}
                        onChange={(e) =>
                          setReviewDraft((prev) => ({
                            ...prev,
                            [order.id]: { ...draft, comment: e.target.value },
                          }))
                        }
                        placeholder="Tulis pengalaman Anda menggunakan layanan..."
                        className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs focus:border-[#00B4F0] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => void handleSubmitReview(order.id)}
                        className="rounded-xl bg-[#00B4F0] px-4 py-2 text-xs font-bold text-slate-950 hover:bg-[#38C9FF]"
                      >
                        Kirim Penilaian
                      </button>
                    </div>
                  </div>
                )}

                {order.status === "completed" && order.ratingGiven && (
                  <div className="mt-4 flex items-center gap-2 text-xs text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span className="font-semibold">
                      Penilaian terkirim ({order.ratingGiven} ★): &ldquo;{order.reviewComment}&rdquo;
                    </span>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
