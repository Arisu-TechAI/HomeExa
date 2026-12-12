import type {
  AdminReportSummary,
  BookingOrder,
  MarketplaceService,
  OrderStatus,
  ProviderProfile,
  PublicUser,
  ServiceAddOn,
  ServiceCategory,
} from "../types/marketplace";

export const PLATFORM_FEE_RATE = 0.05;

export interface PriceBreakdown {
  baseSubtotal: number;
  addOnsSubtotal: number;
  platformFee: number;
  totalAmount: number;
}

export function calculateBookingTotal(
  unitPrice: number,
  hours: number,
  selectedAddOns: ServiceAddOn[],
): PriceBreakdown {
  const safePrice = Math.max(0, Number.isFinite(unitPrice) ? unitPrice : 0);
  const safeHours = Math.max(1, Math.round(Number.isFinite(hours) ? hours : 1));
  const baseSubtotal = safePrice * safeHours;
  const addOnsSubtotal = selectedAddOns.reduce(
    (sum, item) => sum + Math.max(0, Number.isFinite(item.price) ? item.price : 0),
    0,
  );
  const platformFee = Math.round((baseSubtotal + addOnsSubtotal) * PLATFORM_FEE_RATE);
  const totalAmount = baseSubtotal + addOnsSubtotal + platformFee;
  return {
    baseSubtotal,
    addOnsSubtotal,
    platformFee,
    totalAmount,
  };
}

export interface RegistrationValidationInput {
  role: "customer" | "provider";
  name: string;
  email: string;
  phone: string;
  password: string;
  address: string;
  specialty?: string;
  categoryId?: string;
  experienceYears?: number;
  hourlyRate?: number;
  documentName?: string;
}

export function validateRegistrationInput(input: RegistrationValidationInput): string[] {
  const errors: string[] = [];
  if (!input.name || input.name.trim().length < 2) {
    errors.push("Nama lengkap minimal 2 karakter.");
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!input.email || !emailRegex.test(input.email.trim())) {
    errors.push("Format alamat email tidak valid.");
  }
  if (!input.phone || input.phone.replace(/\D/g, "").length < 9) {
    errors.push("Nomor telepon atau WhatsApp minimal 9 digit.");
  }
  if (!input.password || input.password.length < 6) {
    errors.push("Kata sandi minimal 6 karakter.");
  }
  if (!input.address || input.address.trim().length < 6) {
    errors.push("Alamat lengkap minimal 6 karakter.");
  }
  if (input.role === "provider") {
    if (!input.specialty || input.specialty.trim().length < 3) {
      errors.push("Bidang keahlian penyedia jasa wajib diisi.");
    }
    if (!input.categoryId) {
      errors.push("Kategori layanan wajib dipilih.");
    }
    if (
      input.experienceYears === undefined ||
      !Number.isFinite(input.experienceYears) ||
      input.experienceYears < 0
    ) {
      errors.push("Pengalaman kerja (tahun) harus berupa angka valid.");
    }
    if (
      input.hourlyRate === undefined ||
      !Number.isFinite(input.hourlyRate) ||
      input.hourlyRate < 25000
    ) {
      errors.push("Tarif jasa minimal Rp 25.000 per sesi/jam.");
    }
    if (!input.documentName || input.documentName.trim().length === 0) {
      errors.push("Dokumen pendukung (KTP/Sertifikat) wajib diunggah.");
    }
  }
  return errors;
}

const VALID_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending_payment: ["waiting_provider", "payment_failed", "cancelled"],
  payment_failed: ["waiting_provider", "payment_failed", "cancelled"],
  waiting_provider: ["accepted", "rejected_by_provider", "cancelled"],
  accepted: ["in_progress", "cancelled"],
  in_progress: ["completed"],
  completed: [],
  rejected_by_provider: ["waiting_provider", "cancelled"],
  cancelled: [],
};

export function canTransitionOrderStatus(
  from: OrderStatus,
  to: OrderStatus,
): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

export function getOrderStatusLabel(status: OrderStatus): string {
  const labels: Record<OrderStatus, string> = {
    pending_payment: "Menunggu Pembayaran",
    payment_failed: "Pembayaran Gagal",
    waiting_provider: "Menunggu Konfirmasi Penyedia",
    accepted: "Diterima Penyedia",
    in_progress: "Sedang Dikerjakan",
    completed: "Layanan Selesai",
    rejected_by_provider: "Ditolak Penyedia",
    cancelled: "Dibatalkan",
  };
  return labels[status];
}

export function computeAdminMetrics(
  orders: BookingOrder[],
  users: PublicUser[],
  providers: ProviderProfile[],
  categories: ServiceCategory[],
): AdminReportSummary {
  const paidOrders = orders.filter(
    (o) =>
      o.status !== "pending_payment" &&
      o.status !== "payment_failed" &&
      o.status !== "cancelled",
  );
  const totalRevenue = paidOrders.reduce((sum, o) => sum + o.totalAmount, 0);
  const completedOrders = orders.filter((o) => o.status === "completed").length;
  const activeOrders = orders.filter(
    (o) =>
      o.status === "waiting_provider" ||
      o.status === "accepted" ||
      o.status === "in_progress",
  ).length;
  const rejectedOrCancelledOrders = orders.filter(
    (o) => o.status === "rejected_by_provider" || o.status === "cancelled",
  ).length;

  const totalCustomers = users.filter((u) => u.role === "customer").length;
  const approvedProviders = providers.filter(
    (p) => p.verificationStatus === "approved",
  ).length;
  const pendingProviders = providers.filter(
    (p) => p.verificationStatus === "pending_verification",
  ).length;

  const categoryBreakdown = categories.map((cat) => {
    const catOrders = paidOrders.filter((o) => o.categoryId === cat.id);
    return {
      categoryId: cat.id,
      categoryName: cat.name,
      orderCount: catOrders.length,
      revenue: catOrders.reduce((sum, o) => sum + o.totalAmount, 0),
    };
  });

  return {
    totalRevenue,
    totalOrders: orders.length,
    completedOrders,
    activeOrders,
    rejectedOrCancelledOrders,
    totalCustomers,
    approvedProviders,
    pendingProviders,
    categoryBreakdown,
  };
}

export function filterServicesByCategoryAndQuery(
  services: MarketplaceService[],
  categoryId: string,
  query: string,
): MarketplaceService[] {
  const normalizedQuery = query.trim().toLowerCase();
  return services.filter((srv) => {
    if (!srv.active) return false;
    const matchesCategory = categoryId === "all" || srv.categoryId === categoryId;
    if (!matchesCategory) return false;
    if (!normalizedQuery) return true;
    return (
      srv.name.toLowerCase().includes(normalizedQuery) ||
      srv.description.toLowerCase().includes(normalizedQuery) ||
      (srv.location ?? "").toLowerCase().includes(normalizedQuery)
    );
  });
}

export function formatIDR(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export const EMAIL_CHANGE_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export interface EmailCooldownStatus {
  allowed: boolean;
  nextAvailableAt: string | null;
  remainingMs: number;
}

export function canChangeEmail(
  emailUpdatedAt: string | undefined,
  nowMs: number = Date.now(),
): EmailCooldownStatus {
  if (!emailUpdatedAt) {
    return { allowed: true, nextAvailableAt: null, remainingMs: 0 };
  }
  const lastMs = Date.parse(emailUpdatedAt);
  if (!Number.isFinite(lastMs)) {
    return { allowed: true, nextAvailableAt: null, remainingMs: 0 };
  }
  const elapsed = nowMs - lastMs;
  if (elapsed >= EMAIL_CHANGE_COOLDOWN_MS) {
    return { allowed: true, nextAvailableAt: null, remainingMs: 0 };
  }
  const remainingMs = EMAIL_CHANGE_COOLDOWN_MS - Math.max(0, elapsed);
  return {
    allowed: false,
    nextAvailableAt: new Date(lastMs + EMAIL_CHANGE_COOLDOWN_MS).toISOString(),
    remainingMs,
  };
}

export function formatRemainingCooldown(remainingMs: number): string {
  if (remainingMs <= 0) return "sekarang";
  const totalMinutes = Math.ceil(remainingMs / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours <= 0) {
    return `${minutes} menit`;
  }
  if (minutes === 0) {
    return `${hours} jam`;
  }
  return `${hours} jam ${minutes} menit`;
}

export interface ProfileUpdateValidationInput {
  name: string;
  email: string;
  phone: string;
  address: string;
  role?: "customer" | "provider" | "admin";
}

export function validateProfileUpdateInput(input: ProfileUpdateValidationInput): string[] {
  const errors: string[] = [];
  if (!input.name || input.name.trim().length < 2) {
    errors.push("Nama akun minimal 2 karakter.");
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!input.email || !emailRegex.test(input.email.trim())) {
    errors.push("Format alamat email tidak valid.");
  }
  const trimmedPhone = (input.phone ?? "").trim();
  const isDefaultAdminDash = input.role === "admin" && trimmedPhone === "-";
  if (!isDefaultAdminDash && trimmedPhone.replace(/\D/g, "").length < 9) {
    errors.push("Nomor telepon minimal 9 digit.");
  }
  if (!input.address || input.address.trim().length < 4) {
    errors.push("Alamat utama minimal 4 karakter.");
  }
  return errors;
}

export function isSafeStoredFileUrl(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  return /^\/api\/files\/[a-zA-Z0-9_-]+$/.test(trimmed);
}

export function isSafeAvatarUrl(value: string | undefined): boolean {
  if (!value || value.trim() === "") return true;
  const trimmed = value.trim();
  if (trimmed.length > 1_500_000) return false;
  if (isSafeStoredFileUrl(trimmed)) return true;
  if (
    (trimmed.startsWith("/src/assets/images/") || trimmed.startsWith("/assets/aistudio/")) &&
    !trimmed.includes("..")
  ) {
    return /^\/(?:src\/assets\/images|assets\/aistudio)\/[a-zA-Z0-9._-]+$/.test(trimmed);
  }
  return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed);
}

export function sanitizeImageDataUrl(value: unknown, maxLength = 1_500_000): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength) return undefined;
  return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)
    ? trimmed
    : undefined;
}

export function sanitizeDocumentPreview(
  value: unknown,
  maxLength = 2_800_000,
): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength) return undefined;
  if (isSafeStoredFileUrl(trimmed)) return trimmed;
  const isAllowedDataUrl =
    /^data:(?:image\/(?:png|jpeg|jpg|webp|gif)|application\/pdf);base64,[A-Za-z0-9+/=]+$/i.test(
      trimmed,
    );
  return isAllowedDataUrl ? trimmed : undefined;
}

export interface LocationCoords {
  lat: number;
  lng: number;
}

export function sanitizeLocationCoords(input: unknown): LocationCoords | undefined {
  if (!input || typeof input !== "object") return undefined;
  const candidate = input as { lat?: unknown; lng?: unknown };
  const lat = Number(candidate.lat);
  const lng = Number(candidate.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return undefined;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return undefined;
  return {
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
  };
}

export function formatCoordinatesLabel(coords: LocationCoords): string {
  return `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`;
}

export function validateBookingDraft(input: {
  bookingDate: string;
  timeSlot: string;
  address: string;
  hours: number;
}): string[] {
  const errors: string[] = [];
  if (!input.bookingDate || !/^\d{4}-\d{2}-\d{2}$/.test(input.bookingDate.trim())) {
    errors.push("Tanggal kunjungan wajib dipilih.");
  }
  if (!input.timeSlot || input.timeSlot.trim().length < 3) {
    errors.push("Jam kunjungan wajib dipilih.");
  }
  if (!input.address || input.address.trim().length < 6) {
    errors.push("Mohon lengkapi alamat kunjungan minimal 6 karakter.");
  }
  if (!Number.isFinite(input.hours) || input.hours < 1 || input.hours > 8) {
    errors.push("Durasi layanan harus antara 1 hingga 8 jam/unit.");
  }
  return errors;
}

export interface ReverseGeocodeResult {
  formattedAddress: string | null;
  placeId: string | null;
}

export function parseReverseGeocodePayload(payload: unknown): ReverseGeocodeResult {
  if (!payload || typeof payload !== "object") {
    return { formattedAddress: null, placeId: null };
  }
  const data = payload as {
    results?: Array<{
      formattedAddress?: unknown;
      formatted_address?: unknown;
      placeId?: unknown;
      place_id?: unknown;
    }>;
  };
  const first = Array.isArray(data.results) ? data.results[0] : undefined;
  if (!first || typeof first !== "object") {
    return { formattedAddress: null, placeId: null };
  }
  const formatted =
    typeof first.formattedAddress === "string" && first.formattedAddress.trim()
      ? first.formattedAddress.trim()
      : typeof first.formatted_address === "string" && first.formatted_address.trim()
        ? first.formatted_address.trim()
        : null;
  const placeId =
    typeof first.placeId === "string" && first.placeId.trim()
      ? first.placeId.trim()
      : typeof first.place_id === "string" && first.place_id.trim()
        ? first.place_id.trim()
        : null;
  return { formattedAddress: formatted, placeId };
}

export type ProviderVerificationFilter =
  | "all"
  | "pending_verification"
  | "approved"
  | "rejected";

export function filterProvidersByVerification(
  providers: ProviderProfile[],
  filter: ProviderVerificationFilter,
): ProviderProfile[] {
  if (filter === "all") return providers;
  return providers.filter((p) => p.verificationStatus === filter);
}

export function validateProviderChatMessage(message: unknown): string | null {
  if (typeof message !== "string") {
    return "Pesan tidak boleh kosong.";
  }
  const trimmed = message.trim();
  if (trimmed.length === 0) {
    return "Pesan tidak boleh kosong.";
  }
  if (trimmed.length > 1000) {
    return "Pesan maksimal 1.000 karakter.";
  }
  return null;
}

