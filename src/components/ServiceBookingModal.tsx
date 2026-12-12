import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  FileCheck2,
  Loader2,
  MapPin,
  Minus,
  Navigation,
  Plus,
  Star,
  UserCheck,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import type {
  BookingOrder,
  MarketplaceService,
  ProviderProfile,
  PublicUser,
  TimePeriod,
} from "../types/marketplace";
import { apiRequest } from "../utils/apiClient";
import {
  calculateBookingTotal,
  formatCoordinatesLabel,
  formatIDR,
  validateBookingDraft,
  type LocationCoords,
} from "../utils/marketplaceRules";
import { GoogleMapsAddressPicker } from "./GoogleMapsAddressPicker";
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

export function ServiceBookingModal(props: ServiceBookingModalProps) {
  return (
    <AnimatePresence>
      {props.service && (
        <ServiceBookingModalContent key={props.service.id} {...props} service={props.service} />
      )}
    </AnimatePresence>
  );
}

function ServiceBookingModalContent({
  service,
  providers,
  currentUser,
  authToken,
  onClose,
  onRequireAuth,
  onOrderCompletedPayment,
}: Omit<ServiceBookingModalProps, "service"> & { service: MarketplaceService }) {
  const upcomingDates = useMemo(() => buildUpcomingDates(), []);

  const [step, setStep] = useState<"detail" | "booking" | "payment">("detail");
  const [selectedAddOnIds, setSelectedAddOnIds] = useState<string[]>([]);
  const [selectedProviderId, setSelectedProviderId] = useState<string>("anyone");
  const [selectedDate, setSelectedDate] = useState<string>(upcomingDates[0]?.iso ?? "2026-12-10");
  const [timePeriod, setTimePeriod] = useState<TimePeriod>("Morning");
  const [timeSlot, setTimeSlot] = useState<string>("08:00 am");
  const [hours, setHours] = useState<number>(service.durationHours ?? 2);
  const [address, setAddress] = useState<string>(currentUser?.address ?? "");
  const [locationCoords, setLocationCoords] = useState<LocationCoords | null>(null);
  const [isMapPickerOpen, setIsMapPickerOpen] = useState(false);
  const [isOrderPreviewOpen, setIsOrderPreviewOpen] = useState(false);
  const [notes, setNotes] = useState<string>("");
  const [paymentMethod, setPaymentMethod] = useState<string>(PAYMENT_METHODS[0]);

  const [createdOrder, setCreatedOrder] = useState<BookingOrder | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paymentFailedMsg, setPaymentFailedMsg] = useState<string | null>(null);

  const matchingProviders = providers.filter(
    (p) => p.verificationStatus === "approved" && p.available,
  );
  const sortedProviders = [
    ...matchingProviders.filter((p) => p.categoryId === service.categoryId),
    ...matchingProviders.filter((p) => p.categoryId !== service.categoryId),
  ];

  const selectedProvider = sortedProviders.find((p) => p.id === selectedProviderId) ?? null;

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

  const handleRequestOrderPreview = () => {
    setError(null);
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (currentUser.role !== "customer") {
      setError("Hanya akun Customer yang dapat membuat pesanan. Silakan masuk dengan akun Customer.");
      return;
    }
    const draftErrors = validateBookingDraft({
      bookingDate: selectedDate,
      timeSlot,
      address,
      hours,
    });
    if (draftErrors.length > 0) {
      setError(draftErrors[0]);
      return;
    }
    setIsOrderPreviewOpen(true);
  };

  const handleConfirmBooking = async () => {
    setError(null);
    if (!currentUser) {
      setIsOrderPreviewOpen(false);
      onRequireAuth();
      return;
    }
    if (currentUser.role !== "customer") {
      setIsOrderPreviewOpen(false);
      setError("Hanya akun Customer yang dapat membuat pesanan. Silakan masuk dengan akun Customer.");
      return;
    }
    const draftErrors = validateBookingDraft({
      bookingDate: selectedDate,
      timeSlot,
      address,
      hours,
    });
    if (draftErrors.length > 0) {
      setIsOrderPreviewOpen(false);
      setError(draftErrors[0]);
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
          ...(locationCoords ? { locationCoords } : {}),
          notes: notes.trim(),
          selectedAddOnIds,
          paymentMethod,
        },
      });
      setCreatedOrder(res.order);
      setPaymentFailedMsg(null);
      setIsOrderPreviewOpen(false);
      setStep("payment");
    } catch (err) {
      setIsOrderPreviewOpen(false);
      setError(err instanceof Error ? err.message : "Gagal membuat pesanan.");
    } finally {
      setLoading(false);
    }
  };

  const handleExecutePayment = async (simulateFailure = false) => {
    if (!createdOrder) return;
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
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 18, scale: 0.96 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-[#fcfdff] shadow-2xl sm:rounded-3xl"
      >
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
        <div data-lenis-prevent className="flex-1 space-y-6 overflow-y-auto p-5 sm:p-6">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          <AnimatePresence mode="wait">
            {step === "detail" && (
              <motion.div
                key="step-detail"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="space-y-6"
              >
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
                    <span className="text-slate-400">({service.reviewCount})</span>
                  </div>
                </div>
                <p className="text-sm leading-relaxed text-slate-600">{service.description}</p>
                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs font-medium text-slate-500">
                  {service.location && (
                    <>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#008AC4]">
                        <MapPin className="h-3.5 w-3.5" />
                        {service.location}
                      </span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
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
              </motion.div>
            )}

            {step === "booking" && (
              <motion.div
                key="step-booking"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="space-y-6"
              >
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
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="booking-address"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700"
                    >
                      <MapPin className="h-3.5 w-3.5 text-[#0099D6]" />
                      Alamat Kunjungan Lengkap
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsMapPickerOpen((prev) => !prev)}
                      aria-expanded={isMapPickerOpen}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                        isMapPickerOpen
                          ? "bg-[#00b4f0] text-[#020618]"
                          : "border border-[#6cddff] bg-[#ECF9FF] text-[#0077AA] hover:bg-[#D8F3FF]"
                      }`}
                    >
                      <Navigation className="h-3 w-3" />
                      <span>{isMapPickerOpen ? "Tutup Google Maps" : "Ambil Lokasi Google Maps"}</span>
                    </button>
                  </div>
                  <input
                    id="booking-address"
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Contoh: Apartemen Sudirman Suites Tower B No. 18"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#00B4F0] focus:outline-none"
                  />
                  {locationCoords && (
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-600">
                      <span className="inline-flex items-center gap-1 font-medium text-[#008AC4]">
                        <MapPin className="h-3 w-3" />
                        Pin Google Maps: {formatCoordinatesLabel(locationCoords)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setLocationCoords(null)}
                        className="font-semibold text-slate-500 hover:text-slate-900"
                      >
                        Hapus Pin
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <AnimatePresence initial={false}>
                {isMapPickerOpen && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.24, ease: "easeOut" }}
                    className="overflow-hidden"
                  >
                    <GoogleMapsAddressPicker
                      initialAddress={address}
                      initialCoords={locationCoords}
                      onSelectLocation={({ address: nextAddress, coords }) => {
                        setAddress(nextAddress);
                        setLocationCoords(coords);
                      }}
                      onClose={() => setIsMapPickerOpen(false)}
                    />
                  </motion.div>
                )}
              </AnimatePresence>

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
              </motion.div>
            )}

            {step === "payment" && createdOrder && (
              <motion.div
                key="step-payment"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="space-y-5"
              >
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
                {createdOrder.locationCoords && (
                  <p className="mt-1 font-mono text-[11px] text-[#008AC4] tabular-nums">
                    Pin Peta: {formatCoordinatesLabel(createdOrder.locationCoords)}
                  </p>
                )}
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
              </motion.div>
            )}
          </AnimatePresence>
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
                onClick={handleRequestOrderPreview}
                className={`rounded-xl px-6 py-3 text-sm font-bold transition-colors disabled:opacity-60 ${
                  currentUser
                    ? "bg-[#00B4F0] text-slate-950 hover:bg-[#38C9FF]"
                    : "bg-[#01c3ff] text-[#2e282b] hover:bg-[#33d0ff]"
                }`}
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
      </motion.div>

      {/* Pre-Submission Order Preview & Confirmation Popup */}
      <AnimatePresence>
        {isOrderPreviewOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-preview-title"
            onClick={(e) => {
              if (e.target === e.currentTarget && !loading) {
                setIsOrderPreviewOpen(false);
              }
            }}
          >
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.96 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
            >
              <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-[#E5F8FF] to-[#F7FCFF] px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00b4f0] text-[#020618]">
                    <FileCheck2 className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 id="order-preview-title" className="text-sm font-bold text-slate-950">
                      Preview &amp; Konfirmasi Pesanan
                    </h3>
                    <p className="text-[11px] text-slate-600">
                      Periksa kembali detail pesanan sebelum dikirim ke penyedia jasa.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => setIsOrderPreviewOpen(false)}
                  aria-label="Tutup preview pesanan"
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-slate-600 shadow-xs hover:text-slate-950 disabled:opacity-50"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div data-lenis-prevent className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
                <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-[#F8FCFF] p-3.5">
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                    <SafeImage
                      src={service.image}
                      alt={service.name}
                      fallbackTitle={service.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold text-[#008AC4]">Layanan Dipilih</p>
                    <p className="truncate text-sm font-bold text-slate-950">{service.name}</p>
                    <p className="mt-0.5 text-slate-600 tabular-nums">
                      Durasi: {hours} {service.unit} · {formatIDR(service.price)}/{service.unit}
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
                  <div className="flex items-start justify-between gap-4 px-4 py-3">
                    <span className="text-slate-500">Penyedia Jasa</span>
                    <span className="text-right font-bold text-slate-950">
                      {selectedProvider
                        ? `${selectedProvider.displayName} (★ ${selectedProvider.rating.toFixed(1)})`
                        : "Anyone · Penugasan Tercepat"}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-4 px-4 py-3">
                    <span className="text-slate-500">Jadwal Kunjungan</span>
                    <span className="text-right font-bold text-slate-950 tabular-nums">
                      {selectedDate} · {timeSlot} ({timePeriod})
                    </span>
                  </div>
                  <div className="px-4 py-3">
                    <span className="block text-slate-500">Alamat Kunjungan</span>
                    <p className="mt-1 font-semibold leading-relaxed text-slate-950">
                      {address.trim()}
                    </p>
                    {locationCoords && (
                      <p className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] text-[#008AC4] tabular-nums">
                        <MapPin className="h-3 w-3" />
                        Pin Google Maps: {formatCoordinatesLabel(locationCoords)}
                      </p>
                    )}
                  </div>
                  <div className="px-4 py-3">
                    <span className="block text-slate-500">Catatan Khusus</span>
                    <p className="mt-1 font-medium text-slate-800">
                      {notes.trim() || "Tidak ada catatan khusus"}
                    </p>
                  </div>
                  {selectedAddOns.length > 0 && (
                    <div className="px-4 py-3">
                      <span className="block text-slate-500">Layanan Tambahan</span>
                      <ul className="mt-1.5 space-y-1">
                        {selectedAddOns.map((addon) => (
                          <li key={addon.id} className="flex justify-between font-medium text-slate-800">
                            <span>+ {addon.name}</span>
                            <span className="tabular-nums">{formatIDR(addon.price)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5 rounded-2xl border border-[#6cddff]/80 bg-[#F2FBFF] p-4">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal Layanan ({hours} {service.unit})</span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {formatIDR(breakdown.baseSubtotal)}
                    </span>
                  </div>
                  {breakdown.addOnsSubtotal > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>Subtotal Layanan Tambahan</span>
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {formatIDR(breakdown.addOnsSubtotal)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-600">
                    <span>Biaya Layanan Platform (5%)</span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {formatIDR(breakdown.platformFee)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-[#BDEFFF] pt-2 text-sm font-extrabold text-slate-950">
                    <span>Total Pembayaran</span>
                    <span className="tabular-nums">{formatIDR(breakdown.totalAmount)}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-white px-5 py-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => setIsOrderPreviewOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
                >
                  Ubah Pesanan
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleConfirmBooking()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00b4f0] px-5 py-2.5 text-xs font-bold text-[#020618] shadow-xs transition-colors hover:bg-[#38C9FF] disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Mengirim Pesanan...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Konfirmasi &amp; Kirim ke Provider</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
