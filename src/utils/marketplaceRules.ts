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
      srv.description.toLowerCase().includes(normalizedQuery)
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
