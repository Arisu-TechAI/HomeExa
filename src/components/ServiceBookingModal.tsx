import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  MapPin,
  Minus,
  Plus,
  Star,
  UserCheck,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import type {
  BookingOrder,
  MarketplaceService,
  ProviderProfile,
  PublicUser,
  TimePeriod,
} from "../types/marketplace";
import { apiRequest } from "../utils/apiClient";
import { calculateBookingTotal, formatIDR } from "../utils/marketplaceRules";
import { SafeImage } from "./SafeImage";

interface ServiceBookingModalProps {
  service: MarketplaceService | null;
  providers: ProviderProfile[];
  currentUser: PublicUser | null;
  authToken: string | null;
  onClose: () => void;
  onRequireAuth: () => void;
  onOrderCompletedPayment: (order: BookingOrder) => void;
}

const TIME_SLOTS_BY_PERIOD: Record<TimePeriod, string[]> = {
  Morning: ["06:00 am", "07:00 am", "08:00 am", "09:00 am", "10:00 am", "11:00 am"],
  Afternoon: ["12:00 pm", "01:00 pm", "02:00 pm", "03:00 pm", "04:00 pm", "05:00 pm"],
  Night: ["06:00 pm", "07:00 pm", "08:00 pm", "09:00 pm"],
};

const PAYMENT_METHODS = [
  "QRIS Instan",
  "Virtual Account BCA",
  "E-Wallet GoPay / OVO",
  "Kartu Debit / Kredit",
];

function buildUpcomingDates(): Array<{ iso: string; dayShort: string; dayNum: string }> {
  const dayNames = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
  const list: Array<{ iso: string; dayShort: string; dayNum: string }> = [];
  const base = new Date();
  for (let i = 1; i <= 7; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    list.push({
      iso,
      dayShort: dayNames[d.getDay()],
      dayNum: String(d.getDate()).padStart(2, "0"),
    });
  }
  return list;
}

export function ServiceBookingModal({
  service,
  providers,
  currentUser,
  authToken,
  onClose,
  onRequireAuth,
  onOrderCompletedPayment,
}: ServiceBookingModalProps) {
  const upcomingDates = useMemo(() => buildUpcomingDates(), []);

  const [step, setStep] = useState<"detail" | "booking" | "payment">("detail");
  const [selectedAddOnIds, setSelectedAddOnIds] = useState<string[]>([]);
  const [selectedProviderId, setSelectedProviderId] = useState<string>("anyone");
  const [selectedDate, setSelectedDate] = useState<string>(upcomingDates[0]?.iso ?? "2026-12-10");
  const [timePeriod, setTimePeriod] = useState<TimePeriod>("Morning");
  const [timeSlot, setTimeSlot] = useState<string>("08:00 am");
  const [hours, setHours] = useState<number>(service?.durationHours ?? 2);
  const [address, setAddress] = useState<string>(currentUser?.address ?? "");
  const [notes, setNotes] = useState<string>("");
  const [paymentMethod, setPaymentMethod] = useState<string>(PAYMENT_METHODS[0]);

  const [createdOrder, setCreatedOrder] = useState<BookingOrder | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paymentFailedMsg, setPaymentFailedMsg] = useState<string | null>(null);

  if (!service) return null;

  const matchingProviders = providers.filter(
    (p) => p.verificationStatus === "approved" && p.available,
  );
  const sortedProviders = [
    ...matchingProviders.filter((p) => p.categoryId === service.categoryId),
    ...matchingProviders.filter((p) => p.categoryId !== service.categoryId),
  ];

  const selectedAddOns = service.addOns.filter((a) => selectedAddOnIds.includes(a.id));
  const breakdown = calculateBookingTotal(service.price, hours, selectedAddOns);

  const toggleAddOn = (id: string) => {
    setSelectedAddOnIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handlePeriodChange = (period: TimePeriod) => {
    setTimePeriod(period);
    setTimeSlot(TIME_SLOTS_BY_PERIOD[period][0]);
  };

  const handleConfirmBooking = async () => {
    setError(null);
    if (!currentUser || !authToken) {
      onRequireAuth();
      return;
    }
    if (currentUser.role !== "customer") {
      setError("Hanya akun Customer yang dapat membuat pesanan. Silakan masuk dengan akun Customer.");
      return;
    }
    if (!address.trim() || address.trim().length < 6) {
      setError("Mohon lengkapi alamat kunjungan minimal 6 karakter.");
      return;
    }

    setLoading(true);
    try {
      const res = await apiRequest<{ order: BookingOrder }>("/api/bookings", {
        method: "POST",
        token: authToken,
        body: {
          serviceId: service.id,
          providerId: selectedProviderId,
          bookingDate: selectedDate,
          timePeriod,
          timeSlot,
          hours,
          address: address.trim(),
          notes: notes.trim(),
          selectedAddOnIds,
          paymentMethod,
        },
      });
      setCreatedOrder(res.order);
      setPaymentFailedMsg(null);
      setStep("payment");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat pesanan.");
    } finally {
      setLoading(false);
    }
  };

  const handleExecutePayment = async (simulateFailure = false) => {
    if (!createdOrder || !authToken) return;
    setLoading(true);
    setError(null);
    setPaymentFailedMsg(null);
    try {
      const res = await apiRequest<{ order: BookingOrder }>(
        `/api/bookings/${createdOrder.id}/pay`,
        {
          method: "POST",
          token: authToken,
          body: { paymentMethod, simulateFailure },
        },
      );
      setCreatedOrder(res.order);
      onOrderCompletedPayment(res.order);
    } catch (err) {
      setPaymentFailedMsg(
        err instanceof Error
          ? err.message
          : "Pembayaran gagal diproses. Silakan ulangi pembayaran.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-[#fcfdff] shadow-2xl sm:rounded-3xl">
        {/* Top Header */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-[#E5F8FF] to-[#F6FCFF] px-5 py-4">
          <div className="flex items-center gap-3">
            {step !== "detail" && !createdOrder && (
              <button
                type="button"
                onClick={() => setStep("detail")}
                aria-label="Kembali ke detail layanan"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-slate-800 shadow-xs transition-colors hover:bg-slate-50"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <div>
              <h2 id="booking-modal-title" className="text-base font-bold text-slate-950">
                {step === "detail"
                  ? "Detail Layanan"
                  : step === "booking"
                    ? "Atur Jadwal & Penyedia Jasa"
                    : "Pembayaran Pesanan"}
              </h2>
              <p className="text-xs text-slate-600">{service.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail layanan"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-slate-600 shadow-xs transition-colors hover:text-slate-950"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-6 overflow-y-auto p-5 sm:p-6">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {step === "detail" && (
            <>
              <div className="relative h-52 w-full overflow-hidden rounded-2xl bg-slate-100 sm:h-64">
                <SafeImage
                  src={service.image}
                  alt={service.name}
                  fallbackTitle={service.name}
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-2xl font-bold text-slate-950">{service.name}</h3>
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-800 tabular-nums">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                    <span>{service.rating.toFixed(1)}</span>
                    <span className="text-slate-400">({service.reviewCount}+)</span>
                  </div>
                </div>
                <p className="text-sm leading-relaxed text-slate-600">{service.description}</p>
                <div className="flex items-center gap-2 pt-1 text-xs font-medium text-slate-500">
                  <span>Tarif dasar {formatIDR(service.price)} / {service.unit}</span>
                  <span aria-hidden="true">·</span>
                  <span>Estimasi standar {service.durationHours} {service.unit}</span>
                </div>
              </div>

              {/* Add Service Section matching Reference UI */}
              {service.addOns.length > 0 && (
                <div className="space-y-3 border-t border-slate-100 pt-5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-base font-bold text-slate-950">Add Service</h4>
                    <span className="text-xs font-medium text-slate-500">
                      Opsional tambahan layanan
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {service.addOns.map((addon) => {
                      const active = selectedAddOnIds.includes(addon.id);
                      return (
                        <button
                          key={addon.id}
                          type="button"
                          onClick={() => toggleAddOn(addon.id)}
                          className={`flex flex-col justify-between rounded-2xl border p-3.5 text-left transition-all ${
                            active
                              ? "border-[#00B4F0] bg-[#ECF9FF] shadow-xs"
                              : "border-slate-200 bg-white hover:border-slate-300"
                          }`}
                        >
                          <div>
                            <p className="text-sm font-bold text-slate-900">{addon.name}</p>
                            <p className="mt-1 text-xs font-semibold text-slate-600 tabular-nums">
                              +{formatIDR(addon.price)}
                            </p>
                          </div>
                          <div className="mt-3 flex justify-end">
                            <span
                              className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                                active
                                  ? "bg-[#00B4F0] text-slate-950"
                                  : "bg-amber-400/20 text-amber-700"
                              }`}
                            >
                              {active ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          {step === "booking" && (
            <>
              {/* Horizontal Date Scroller matching Reference UI */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-950">
                    <Calendar className="h-4 w-4 text-[#0099D6]" />
                    Pilih Tanggal Kunjungan
                  </span>
                  <span className="text-xs font-medium text-slate-500 tabular-nums">
                    {selectedDate}
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-1.5 rounded-2xl bg-gradient-to-b from-[#E7F8FF] to-[#F5FCFF] p-2.5">
                  {upcomingDates.map((d) => {
                    const active = selectedDate === d.iso;
                    return (
                      <button
                        key={d.iso}
                        type="button"
                        onClick={() => setSelectedDate(d.iso)}
                        className={`flex flex-col items-center justify-center rounded-2xl py-2.5 text-center transition-all ${
                          active
                            ? "bg-[#00B4F0] text-slate-950 shadow-sm"
                            : "bg-white/80 text-slate-700 hover:bg-white"
                        }`}
                      >
                        <span className="text-[11px] font-semibold">{d.dayShort}</span>
                        <span className="mt-1 text-sm font-extrabold tabular-nums">
                          {d.dayNum}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Preferred Professional Cards matching Reference UI */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-slate-950">Preferred Professional</h3>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <button
                    type="button"
                    onClick={() => setSelectedProviderId("anyone")}
                    className={`flex flex-col items-center rounded-2xl border p-3 text-center transition-all ${
                      selectedProviderId === "anyone"
                        ? "border-[#00B4F0] bg-[#ECF9FF] ring-2 ring-[#6cddff]/40"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#00B4F0] text-white">
                      <UserCheck className="h-5 w-5" />
                    </div>
                    <span className="mt-2 text-sm font-bold text-slate-950">Anyone</span>
                    <span className="text-[11px] text-slate-500">Penugasan Cepat</span>
                    <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-slate-800 tabular-nums">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      4.9
                    </span>
                  </button>

                  {sortedProviders.map((prov) => {
                    const active = selectedProviderId === prov.id;
                    return (
                      <button
                        key={prov.id}
                        type="button"
                        onClick={() => setSelectedProviderId(prov.id)}
                        className={`flex flex-col items-center rounded-2xl border p-3 text-center transition-all ${
                          active
                            ? "border-[#00B4F0] bg-[#ECF9FF] ring-2 ring-[#6cddff]/40"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <div className="h-12 w-12 overflow-hidden rounded-full bg-slate-100">
                          <SafeImage
                            src={prov.avatarUrl}
                            alt={prov.displayName}
                            fallbackTitle={prov.displayName}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <span className="mt-2 line-clamp-1 text-sm font-bold text-slate-950">
                          {prov.displayName}
                        </span>
                        <span className="text-[11px] text-slate-500 tabular-nums">
                          {prov.experienceYears} Thn Pengalaman
                        </span>
                        <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-slate-800 tabular-nums">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          {prov.rating.toFixed(1)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Choose Time matching Reference UI */}
              <div className="space-y-3">
                <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-950">
                  <Clock className="h-4 w-4 text-[#0099D6]" />
                  Choose Time
                </span>
                <div className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1">
                  {(["Morning", "Afternoon", "Night"] as TimePeriod[]).map((period) => (
                    <button
                      key={period}
                      type="button"
                      onClick={() => handlePeriodChange(period)}
                      className={`rounded-xl px-3 py-2 text-xs font-bold transition-colors sm:text-sm ${
                        timePeriod === period
                          ? "bg-[#00B4F0] text-slate-950 shadow-xs"
                          : "text-slate-600 hover:text-slate-950"
                      }`}
                    >
                      {period}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {TIME_SLOTS_BY_PERIOD[timePeriod].map((slot) => {
                    const active = timeSlot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setTimeSlot(slot)}
                        className={`rounded-xl border px-2.5 py-2.5 text-xs font-semibold tabular-nums transition-colors ${
                          active
                            ? "border-[#00B4F0] bg-[#00B4F0] text-slate-950"
                            : "border-slate-200 bg-white text-slate-700 hover:border-[#00B4F0]"
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Duration & Address */}
              <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
                <div>
                  <span className="block text-xs font-semibold text-slate-700">
                    Durasi ({service.unit})
                  </span>
                  <div className="mt-1.5 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-2 py-1.5">
                    <button
                      type="button"
                      aria-label="Kurangi durasi"
                      onClick={() => setHours((h) => Math.max(1, h - 1))}
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="text-sm font-bold text-slate-950 tabular-nums">
                      {hours} {service.unit}
                    </span>
                    <button
                      type="button"
                      aria-label="Tambah durasi"
                      onClick={() => setHours((h) => Math.min(8, h + 1))}
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="booking-address"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700"
                  >
                    <MapPin className="h-3.5 w-3.5 text-[#0099D6]" />
                    Alamat Kunjungan Lengkap
                  </label>
                  <input
                    id="booking-address"
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Contoh: Apartemen Sudirman Suites Tower B No. 18"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#00B4F0] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="booking-notes" className="block text-xs font-semibold text-slate-700">
                  Catatan Khusus untuk Penyedia Jasa (Opsional)
                </label>
                <input
                  id="booking-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: Fokus area dapur atau bawa tangga lipat"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#00B4F0] focus:outline-none"
                />
              </div>

              {/* Price Summary */}
              <div className="space-y-1.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-600">
                <div className="flex justify-between">
                  <span>
                    Layanan ({hours} {service.unit})
                  </span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {formatIDR(breakdown.baseSubtotal)}
                  </span>
                </div>
                {breakdown.addOnsSubtotal > 0 && (
                  <div className="flex justify-between">
                    <span>Layanan Tambahan ({selectedAddOns.length})</span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {formatIDR(breakdown.addOnsSubtotal)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Biaya Layanan Platform (5%)</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {formatIDR(breakdown.platformFee)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-950">
                  <span>Total Pembayaran</span>
                  <span className="tabular-nums">{formatIDR(breakdown.totalAmount)}</span>
                </div>
              </div>
            </>
          )}

          {step === "payment" && createdOrder && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-[#6cddff] bg-[#F2FBFF] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-600">Nomor Pesanan</span>
                  <span className="font-mono text-sm font-bold text-slate-950 tabular-nums">
                    {createdOrder.id}
                  </span>
                </div>
                <p className="mt-2 text-base font-bold text-slate-950">
                  {createdOrder.serviceName} · {createdOrder.providerName}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {createdOrder.bookingDate} · {createdOrder.timeSlot} ({createdOrder.timePeriod}) ·{" "}
                  {createdOrder.address}
                </p>
                <p className="mt-3 text-lg font-extrabold text-slate-950 tabular-nums">
                  {formatIDR(createdOrder.totalAmount)}
                </p>
              </div>

              {paymentFailedMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
                >
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                  <div>
                    <p className="font-bold">Pembayaran Gagal</p>
                    <p className="mt-0.5 text-xs">{paymentFailedMsg}</p>
                  </div>
                </div>
              )}

              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <CreditCard className="h-4 w-4 text-[#0099D6]" />
                  Pilih Metode Pembayaran
                </span>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {PAYMENT_METHODS.map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethod(method)}
                      className={`rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-colors ${
                        paymentMethod === method
                          ? "border-[#00B4F0] bg-[#ECF9FF] text-slate-950"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                      }`}
                    >
                      {method}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2.5 pt-2 sm:flex-row">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleExecutePayment(false)}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#00B4F0] px-5 py-3.5 text-sm font-bold text-slate-950 transition-colors hover:bg-[#38C9FF] disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {loading
                    ? "Memproses..."
                    : paymentFailedMsg
                      ? "Ulangi Pembayaran"
                      : "Bayar & Buat Pesanan"}
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleExecutePayment(true)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-xs font-semibold text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                >
                  Simulasi Gagal Bayar
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Sticky Action Bar matching Reference UI */}
        {step !== "payment" && (
          <div className="flex items-center justify-between gap-4 border-t border-slate-100 bg-white px-5 py-4">
            <div>
              <span className="block text-[11px] font-medium text-slate-500">Estimasi Total</span>
              <span className="text-lg font-extrabold text-slate-950 tabular-nums">
                {formatIDR(breakdown.totalAmount)}
              </span>
            </div>

            {step === "detail" ? (
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                >
                  Kembali
                </button>
                <button
                  type="button"
                  onClick={() => setStep("booking")}
                  className="rounded-xl bg-[#00B4F0] px-6 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-[#38C9FF]"
                >
                  Pesan Layanan
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleConfirmBooking()}
                className="rounded-xl bg-[#00B4F0] px-6 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-[#38C9FF] disabled:opacity-60"
              >
                {currentUser
                  ? loading
                    ? "Menyimpan..."
                    : "Konfirmasi Pesanan"
                  : "Masuk untuk Memesan"}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
