export type UserRole = "customer" | "provider" | "admin";

export type ProviderVerificationStatus =
  | "pending_verification"
  | "approved"
  | "rejected";

export type CustomerStatus = "active" | "suspended";

export type OrderStatus =
  | "pending_payment"
  | "payment_failed"
  | "waiting_provider"
  | "accepted"
  | "in_progress"
  | "completed"
  | "rejected_by_provider"
  | "cancelled";

export type TimePeriod = "Morning" | "Afternoon" | "Night";

export interface PublicUser {
  id: string;
  username?: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  avatarUrl?: string;
  emailUpdatedAt?: string;
  role: UserRole;
  customerStatus?: CustomerStatus;
  createdAt: string;
}

export interface ProviderProfile {
  id: string;
  userId: string;
  displayName: string;
  categoryId: string;
  specialty: string;
  experienceYears: number;
  hourlyRate: number;
  serviceArea: string;
  bio: string;
  avatarUrl: string;
  rating: number;
  reviewCount: number;
  available: boolean;
  verificationStatus: ProviderVerificationStatus;
  rejectionReason?: string;
  documentName: string;
  documentType: string;
  documentPreview?: string;
  updatedAt: string;
}

export interface ServiceCategory {
  id: string;
  name: string;
  slug: string;
  summary: string;
  active: boolean;
}

export interface ServiceAddOn {
  id: string;
  name: string;
  price: number;
}

export interface MarketplaceService {
  id: string;
  categoryId: string;
  providerId?: string;
  location?: string;
  name: string;
  price: number;
  unit: string;
  durationHours: number;
  rating: number;
  reviewCount: number;
  description: string;
  image: string;
  active: boolean;
  addOns: ServiceAddOn[];
}

export interface GalleryDocumentationItem {
  id: string;
  title: string;
  category: string;
  categoryId?: string;
  caption: string;
  image: string;
  providerName?: string;
  serviceName?: string;
  createdAt?: string;
  isWorkDocumentation?: boolean;
}

export interface OrderNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: "info" | "success" | "warning" | "error";
  read: boolean;
  createdAt: string;
}

export interface BookingOrder {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  providerId: string;
  providerName: string;
  serviceId: string;
  serviceName: string;
  categoryId: string;
  bookingDate: string;
  timePeriod: TimePeriod;
  timeSlot: string;
  hours: number;
  address: string;
  locationCoords?: {
    lat: number;
    lng: number;
  };
  notes: string;
  selectedAddOns: ServiceAddOn[];
  baseSubtotal: number;
  addOnsSubtotal: number;
  platformFee: number;
  totalAmount: number;
  paymentMethod: string;
  status: OrderStatus;
  rejectionReason?: string;
  completionProofUrl?: string;
  completionNote?: string;
  completedAt?: string;
  ratingGiven?: number;
  reviewComment?: string;
  reviewPhotoUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminReportSummary {
  totalRevenue: number;
  totalOrders: number;
  completedOrders: number;
  activeOrders: number;
  rejectedOrCancelledOrders: number;
  totalCustomers: number;
  approvedProviders: number;
  pendingProviders: number;
  categoryBreakdown: Array<{
    categoryId: string;
    categoryName: string;
    orderCount: number;
    revenue: number;
  }>;
}

export interface ProviderAdminMessage {
  id: string;
  providerId: string;
  senderRole: "admin" | "provider";
  senderUserId: string;
  senderName: string;
  message: string;
  createdAt: string;
}

export interface ActivityLogEntry {
  id: string;
  actorUserId: string;
  actorRole: UserRole | "system";
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface StorageSummary {
  dialect: "postgres" | "mysql";
  mode: string;
  externalConnected: boolean;
  totalFiles: number;
  totalOriginalBytes: number;
  totalStoredBytes: number;
  totalActivityLogs: number;
}

