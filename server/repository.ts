import crypto from "crypto";
import fs from "fs";
import path from "path";
import { APP_CONFIG } from "../appConfig.js";
import type {
  ActivityLogEntry,
  BookingOrder,
  GalleryDocumentationItem,
  MarketplaceService,
  OrderNotification,
  ProviderAdminMessage,
  ProviderProfile,
  PublicUser,
  ServiceAddOn,
  ServiceCategory,
  StorageSummary,
  UserRole,
} from "../src/types/marketplace.js";
import { db, type SqlExecutor } from "./db.js";
import { saveDataUrlToMediaFile } from "./mediaStore.js";
import { hashSecret, type SessionRecord, type StoreState, type StoredUser } from "./crypto.js";

export interface AdminCredentialRecord {
  username?: string;
  email: string;
  passwordHash: string;
  passwordSalt: string;
  claimedAt: string;
  passwordUpdatedViaReset?: boolean;
}

export interface AdminProfileRecord {
  username?: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  avatarUrl?: string;
  emailUpdatedAt?: string;
  createdAt?: string;
}

export interface PasswordResetChallengeRecord {
  email: string;
  targetType: "user" | "admin";
  userId: string;
  role: "customer" | "provider" | "admin";
  codeHash: string;
  codeSalt: string;
  expiresAt: number;
  attempts: number;
  createdAt: string;
}

function createInitialSeed(): StoreState {
  const now = new Date().toISOString();

  const users: StoredUser[] = [
    {
      id: "cust-siti",
      username: "siti",
      name: "Siti Rahma",
      email: "siti.rahma@homeexa.id",
      phone: "081288991122",
      address: "Apartemen Pakubuwono View Tower A Lt. 12, Jakarta Selatan",
      role: "customer",
      customerStatus: "active",
      createdAt: now,
    },
    {
      id: "cust-dimas",
      username: "dimas",
      name: "Dimas Pratama",
      email: "dimas.pratama@homeexa.id",
      phone: "081377665544",
      address: "Jl. Kemang Timur No. 48, Jakarta Selatan",
      role: "customer",
      customerStatus: "active",
      createdAt: now,
    },
    {
      id: "prov-user-regina",
      username: "regina",
      name: "Regina Putri",
      email: "regina.putri@homeexa.id",
      phone: "081122334455",
      address: "Kebayoran Baru, Jakarta Selatan",
      role: "provider",
      createdAt: now,
    },
    {
      id: "prov-user-tanya",
      username: "tanya",
      name: "Tanya Larasati",
      email: "tanya.larasati@homeexa.id",
      phone: "081233445566",
      address: "Menteng, Jakarta Pusat",
      role: "provider",
      createdAt: now,
    },
    {
      id: "prov-user-bagas",
      username: "bagas",
      name: "Bagas Santoso",
      email: "bagas.santoso@homeexa.id",
      phone: "081566778899",
      address: "Pondok Indah, Jakarta Selatan",
      role: "provider",
      createdAt: now,
    },
    {
      id: "prov-user-hendra",
      username: "hendra",
      name: "Hendra Kusuma",
      email: "hendra.kusuma@homeexa.id",
      phone: "081788990011",
      address: "BSD City, Tangerang Selatan",
      role: "provider",
      createdAt: now,
    },
  ];

  const providers: ProviderProfile[] = [
    {
      id: "prov-regina",
      userId: "prov-user-regina",
      displayName: "Regina Putri",
      categoryId: "home-cleaning",
      specialty: "Deep Home & Apartment Cleaning",
      experienceYears: 5,
      hourlyRate: 120000,
      serviceArea: "Jakarta Selatan & Pusat",
      bio: "Spesialis perawatan kebersihan interior apartemen dan hunian modern dengan peralatan ramah lingkungan bersertifikat.",
      avatarUrl: "/src/assets/images/provider_portrait_regina_1796803096807.jpg",
      rating: 5.0,
      reviewCount: 142,
      available: true,
      verificationStatus: "approved",
      documentName: "sertifikat_kebersihan_regina.pdf",
      documentType: "application/pdf",
      updatedAt: now,
    },
    {
      id: "prov-tanya",
      userId: "prov-user-tanya",
      displayName: "Tanya Larasati",
      categoryId: "ironing-laundry",
      specialty: "Executive Ironing, Wardrobe & Linen Care",
      experienceYears: 4,
      hourlyRate: 110000,
      serviceArea: "Jakarta Pusat & Selatan",
      bio: "Berpengalaman menata lemari pakaian keluarga dan menyetrika tekstil halus dengan standar perhotelan.",
      avatarUrl: "/src/assets/images/service_ironing_laundry_1796803097203.jpg",
      rating: 4.8,
      reviewCount: 98,
      available: true,
      verificationStatus: "approved",
      documentName: "sertifikat_garment_tanya.pdf",
      documentType: "application/pdf",
      updatedAt: now,
    },
    {
      id: "prov-bagas",
      userId: "prov-user-bagas",
      displayName: "Bagas Santoso",
      categoryId: "ac-maintenance",
      specialty: "Teknisi AC Split & Inverter Bersertifikat",
      experienceYears: 6,
      hourlyRate: 145000,
      serviceArea: "Jabodetabek",
      bio: "Teknisi pendingin udara bersertifikat BNSP untuk perawatan berkala, pencucian unit, dan kalibrasi refrigeran.",
      avatarUrl: "/src/assets/images/service_ac_maintenance_1796803097457.jpg",
      rating: 4.9,
      reviewCount: 186,
      available: true,
      verificationStatus: "approved",
      documentName: "lisensi_teknisi_bagas.pdf",
      documentType: "application/pdf",
      updatedAt: now,
    },
    {
      id: "prov-hendra",
      userId: "prov-user-hendra",
      displayName: "Hendra Kusuma",
      categoryId: "balcony-garden",
      specialty: "Balcony, Glass & Outdoor Detailing",
      experienceYears: 3,
      hourlyRate: 135000,
      serviceArea: "Jakarta Barat & Tangerang Selatan",
      bio: "Menangani pembersihan kaca balkon, dek kayu, dan perawatan tanaman hias area outdoor apartemen.",
      avatarUrl: "/src/assets/images/service_balcony_cleaning_1796803095807.jpg",
      rating: 4.7,
      reviewCount: 41,
      available: true,
      verificationStatus: "pending_verification",
      documentName: "ktp_dan_sertifikat_hendra.jpg",
      documentType: "image/jpeg",
      updatedAt: now,
    },
  ];

  const categories: ServiceCategory[] = APP_CONFIG.categories.map((cat) => ({ ...cat }));
  const services: MarketplaceService[] = APP_CONFIG.products.map((prod) => ({
    ...prod,
    active: true,
    addOns: prod.addOns.map((a) => ({ ...a })),
  }));

  const orders: BookingOrder[] = [
    {
      id: "HX-2026-1041",
      customerId: "cust-siti",
      customerName: "Siti Rahma",
      customerPhone: "081288991122",
      providerId: "prov-regina",
      providerName: "Regina Putri",
      serviceId: "srv-home-cleaning",
      serviceName: "Signature Home Cleaning",
      categoryId: "home-cleaning",
      bookingDate: "2026-12-10",
      timePeriod: "Morning",
      timeSlot: "08:00 am",
      hours: 2,
      address: "Apartemen Pakubuwono View Tower A Lt. 12, Jakarta Selatan",
      notes: "Fokus ruang keluarga dan balkon depan.",
      selectedAddOns: [{ id: "addon-balcony", name: "Balcony Cleaning", price: 65000 }],
      baseSubtotal: 240000,
      addOnsSubtotal: 65000,
      platformFee: 15250,
      totalAmount: 320250,
      paymentMethod: "QRIS Instan",
      status: "completed",
      completionProofUrl: "/assets/aistudio/Gambar_1_090f4dfa.jpeg",
      completionNote: "Area ruang keluarga, kaca jendela, dan balkon selesai dibersihkan menyeluruh.",
      completedAt: now,
      ratingGiven: 5,
      reviewComment: "Pengerjaan sangat rapi, bersih menyeluruh, dan datang tepat waktu.",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "HX-2026-1042",
      customerId: "cust-dimas",
      customerName: "Dimas Pratama",
      customerPhone: "081377665544",
      providerId: "prov-regina",
      providerName: "Regina Putri",
      serviceId: "srv-home-cleaning",
      serviceName: "Signature Home Cleaning",
      categoryId: "home-cleaning",
      bookingDate: "2026-12-12",
      timePeriod: "Morning",
      timeSlot: "09:00 am",
      hours: 2,
      address: "Jl. Kemang Timur No. 48, Jakarta Selatan",
      notes: "Mohon bawa cairan pembersih kayu netral.",
      selectedAddOns: [],
      baseSubtotal: 240000,
      addOnsSubtotal: 0,
      platformFee: 12000,
      totalAmount: 252000,
      paymentMethod: "Virtual Account BCA",
      status: "waiting_provider",
      createdAt: now,
      updatedAt: now,
    },
  ];

  const notifications: OrderNotification[] = [
    {
      id: "notif-1",
      userId: "prov-user-regina",
      title: "Pesanan Baru Masuk",
      message: "Dimas Pratama memesan Signature Home Cleaning untuk 2026-12-12 pukul 09:00 am.",
      type: "info",
      read: false,
      createdAt: now,
    },
  ];

  const providerChats: ProviderAdminMessage[] = [
    {
      id: "pchat-1",
      providerId: "prov-hendra",
      senderRole: "provider",
      senderUserId: "prov-user-hendra",
      senderName: "Hendra Kusuma",
      message:
        "Halo Admin, saya sudah mengunggah KTP dan sertifikat keahlian untuk layanan Teras & Luar Ruangan. Mohon informasikan jika ada dokumen tambahan yang diperlukan.",
      createdAt: now,
    },
  ];

  const galleryItems: GalleryDocumentationItem[] = [
    {
      id: "gal-doc-HX-2026-1041",
      title: "Signature Home Cleaning · Regina Putri",
      category: "Kebersihan Rumah",
      categoryId: "home-cleaning",
      caption: "Area ruang keluarga, kaca jendela, dan balkon selesai dibersihkan menyeluruh.",
      image: "/assets/aistudio/Gambar_1_090f4dfa.jpeg",
      providerName: "Regina Putri",
      serviceName: "Signature Home Cleaning",
      createdAt: now,
      isWorkDocumentation: true,
    },
    ...APP_CONFIG.gallery.map((item) => ({
      ...item,
      isWorkDocumentation: false,
      createdAt: now,
    })),
  ];

  return {
    users,
    providers,
    categories,
    services,
    orders,
    notifications,
    providerChats,
    galleryItems,
  };
}

function parseJsonSafe<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mapUserRow(r: Record<string, unknown>): StoredUser {
  return {
    id: String(r.id),
    username: r.username ? String(r.username) : undefined,
    name: String(r.name),
    email: String(r.email),
    phone: String(r.phone),
    address: String(r.address),
    avatarUrl: r.avatar_url ? String(r.avatar_url) : undefined,
    emailUpdatedAt: r.email_updated_at ? String(r.email_updated_at) : undefined,
    role: r.role as UserRole,
    customerStatus: r.customer_status
      ? (String(r.customer_status) as "active" | "suspended")
      : undefined,
    passwordHash: r.password_hash ? String(r.password_hash) : undefined,
    passwordSalt: r.password_salt ? String(r.password_salt) : undefined,
    createdAt: String(r.created_at),
  };
}

function mapProviderRow(r: Record<string, unknown>): ProviderProfile {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    displayName: String(r.display_name),
    categoryId: String(r.category_id),
    specialty: String(r.specialty),
    experienceYears: Number(r.experience_years),
    hourlyRate: Number(r.hourly_rate),
    serviceArea: String(r.service_area),
    bio: String(r.bio),
    avatarUrl: String(r.avatar_url),
    rating: Number(r.rating),
    reviewCount: Number(r.review_count),
    available: Boolean(r.available),
    verificationStatus: String(
      r.verification_status,
    ) as ProviderProfile["verificationStatus"],
    rejectionReason: r.rejection_reason ? String(r.rejection_reason) : undefined,
    documentName: String(r.document_name),
    documentType: String(r.document_type),
    documentPreview: r.document_preview ? String(r.document_preview) : undefined,
    updatedAt: String(r.updated_at),
  };
}

function mapCategoryRow(r: Record<string, unknown>): ServiceCategory {
  return {
    id: String(r.id),
    name: String(r.name),
    slug: String(r.slug),
    summary: String(r.summary),
    active: Boolean(r.active),
  };
}

function mapServiceRow(r: Record<string, unknown>): MarketplaceService {
  return {
    id: String(r.id),
    categoryId: String(r.category_id),
    providerId: r.provider_id ? String(r.provider_id) : undefined,
    location: r.location ? String(r.location) : undefined,
    name: String(r.name),
    price: Number(r.price),
    unit: String(r.unit),
    durationHours: Number(r.duration_hours),
    rating: Number(r.rating),
    reviewCount: Number(r.review_count),
    description: String(r.description),
    image: String(r.image),
    active: Boolean(r.active),
    addOns: parseJsonSafe<ServiceAddOn[]>(String(r.add_ons_json ?? "[]"), []),
  };
}

function mapOrderRow(r: Record<string, unknown>): BookingOrder {
  const coords = parseJsonSafe<BookingOrder["locationCoords"] | undefined>(
    r.location_coords_json ? String(r.location_coords_json) : undefined,
    undefined,
  );
  return {
    id: String(r.id),
    customerId: String(r.customer_id),
    customerName: String(r.customer_name),
    customerPhone: String(r.customer_phone),
    providerId: String(r.provider_id),
    providerName: String(r.provider_name),
    serviceId: String(r.service_id),
    serviceName: String(r.service_name),
    categoryId: String(r.category_id),
    bookingDate: String(r.booking_date),
    timePeriod: String(r.time_period) as BookingOrder["timePeriod"],
    timeSlot: String(r.time_slot),
    hours: Number(r.hours),
    address: String(r.address),
    ...(coords ? { locationCoords: coords } : {}),
    notes: String(r.notes ?? ""),
    selectedAddOns: parseJsonSafe<ServiceAddOn[]>(String(r.selected_add_ons_json ?? "[]"), []),
    baseSubtotal: Number(r.base_subtotal),
    addOnsSubtotal: Number(r.add_ons_subtotal),
    platformFee: Number(r.platform_fee),
    totalAmount: Number(r.total_amount),
    paymentMethod: String(r.payment_method),
    status: String(r.status) as BookingOrder["status"],
    rejectionReason: r.rejection_reason ? String(r.rejection_reason) : undefined,
    completionProofUrl: r.completion_proof_url ? String(r.completion_proof_url) : undefined,
    completionNote: r.completion_note ? String(r.completion_note) : undefined,
    completedAt: r.completed_at ? String(r.completed_at) : undefined,
    ratingGiven:
      r.rating_given !== null && r.rating_given !== undefined ? Number(r.rating_given) : undefined,
    reviewComment: r.review_comment ? String(r.review_comment) : undefined,
    reviewPhotoUrl: r.review_photo_url ? String(r.review_photo_url) : undefined,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

function mapNotificationRow(r: Record<string, unknown>): OrderNotification {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    title: String(r.title),
    message: String(r.message),
    type: String(r.type) as OrderNotification["type"],
    read: Boolean(r.is_read),
    createdAt: String(r.created_at),
  };
}

function mapChatRow(r: Record<string, unknown>): ProviderAdminMessage {
  return {
    id: String(r.id),
    providerId: String(r.provider_id),
    senderRole: String(r.sender_role) as "admin" | "provider",
    senderUserId: String(r.sender_user_id),
    senderName: String(r.sender_name),
    message: String(r.message),
    createdAt: String(r.created_at),
  };
}

function mapGalleryRow(r: Record<string, unknown>): GalleryDocumentationItem {
  return {
    id: String(r.id),
    title: String(r.title),
    category: String(r.category),
    categoryId: r.category_id ? String(r.category_id) : undefined,
    caption: String(r.caption),
    image: String(r.image),
    providerName: r.provider_name ? String(r.provider_name) : undefined,
    serviceName: r.service_name ? String(r.service_name) : undefined,
    createdAt: r.created_at ? String(r.created_at) : undefined,
    isWorkDocumentation: Boolean(r.is_work_documentation),
  };
}

function mapActivityLogRow(r: Record<string, unknown>): ActivityLogEntry {
  return {
    id: String(r.id),
    actorUserId: String(r.actor_user_id),
    actorRole: String(r.actor_role) as ActivityLogEntry["actorRole"],
    actorName: String(r.actor_name),
    action: String(r.action),
    entityType: String(r.entity_type),
    entityId: String(r.entity_id),
    summary: String(r.summary),
    metadata: parseJsonSafe<Record<string, unknown> | undefined>(
      r.metadata_json ? String(r.metadata_json) : undefined,
      undefined,
    ),
    createdAt: String(r.created_at),
  };
}

class MarketplaceRepository {
  private readyPromise: Promise<void> | null = null;

  async init(): Promise<void> {
    if (this.readyPromise) return this.readyPromise;
    this.readyPromise = this.initializeAndMigrate();
    return this.readyPromise;
  }

  private async initializeAndMigrate(): Promise<void> {
    await db.init();
    const existingCats = await db.query<{ cnt: number | string }>(
      "SELECT COUNT(*) AS cnt FROM categories",
    );
    const existingUsers = await db.query<{ cnt: number | string }>(
      "SELECT COUNT(*) AS cnt FROM users",
    );
    const catCount = Number(existingCats[0]?.cnt ?? 0);
    const userCount = Number(existingUsers[0]?.cnt ?? 0);

    if (catCount > 0 || userCount > 0) {
      return;
    }

    // Check if legacy JSON store exists and migrate it cleanly, else seed fresh data
    const legacyStorePath = path.resolve(process.cwd(), ".data", "homeexa-store.json");
    const legacySessionsPath = path.resolve(process.cwd(), ".data", "homeexa-sessions.json");
    let sourceState: StoreState | null = null;
    let migratedFromLegacy = false;

    if (fs.existsSync(legacyStorePath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(legacyStorePath, "utf-8")) as StoreState;
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.categories)) {
          sourceState = parsed;
          migratedFromLegacy = true;
        }
      } catch {
        // Fallback to initial seed
      }
    }

    if (!sourceState) {
      sourceState = createInitialSeed();
    }

    await db.transaction(async (tx) => {
      for (const user of sourceState!.users) {
        let avatarUrl = user.avatarUrl ?? null;
        if (avatarUrl && avatarUrl.startsWith("data:")) {
          const saved = await saveDataUrlToMediaFile(
            {
              dataUrl: avatarUrl,
              ownerUserId: user.id,
              purpose: "avatar",
              accessScope: "public",
              originalName: `avatar-${user.id}`,
            },
            tx,
          );
          if (saved) avatarUrl = saved.url;
        }
        await tx.execute(
          `INSERT INTO users (
            id, username, name, email, phone, address, avatar_url, email_updated_at,
            role, customer_status, password_hash, password_salt, created_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
          [
            user.id,
            user.username ?? null,
            user.name,
            user.email.toLowerCase(),
            user.phone,
            user.address,
            avatarUrl,
            user.emailUpdatedAt ?? null,
            user.role,
            user.customerStatus ?? null,
            user.passwordHash ?? null,
            user.passwordSalt ?? null,
            user.createdAt,
          ],
        );
      }

      if (sourceState!.adminCredential) {
        const ac = sourceState!.adminCredential;
        await tx.execute(
          `INSERT INTO admin_credentials (
            id, username, email, password_hash, password_salt, claimed_at, password_updated_via_reset
          ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            "admin-root",
            ac.username ?? null,
            ac.email.toLowerCase(),
            ac.passwordHash,
            ac.passwordSalt,
            ac.claimedAt,
            Boolean(ac.passwordUpdatedViaReset),
          ],
        );
      }

      if (sourceState!.adminProfile) {
        const ap = sourceState!.adminProfile;
        let avatarUrl = ap.avatarUrl ?? null;
        if (avatarUrl && avatarUrl.startsWith("data:")) {
          const saved = await saveDataUrlToMediaFile(
            {
              dataUrl: avatarUrl,
              ownerUserId: "admin-root",
              purpose: "avatar",
              accessScope: "public",
              originalName: "avatar-admin",
            },
            tx,
          );
          if (saved) avatarUrl = saved.url;
        }
        await tx.execute(
          `INSERT INTO admin_profiles (
            id, username, name, email, phone, address, avatar_url, email_updated_at, created_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [
            "admin-root",
            ap.username ?? null,
            ap.name,
            ap.email.toLowerCase(),
            ap.phone,
            ap.address,
            avatarUrl,
            ap.emailUpdatedAt ?? null,
            ap.createdAt ?? new Date().toISOString(),
          ],
        );
      }

      for (const cat of sourceState!.categories) {
        await tx.execute(
          `INSERT INTO categories (id, name, slug, summary, active) VALUES ($1, $2, $3, $4, $5)`,
          [cat.id, cat.name, cat.slug, cat.summary, Boolean(cat.active)],
        );
      }

      for (const prov of sourceState!.providers) {
        let avatarUrl = prov.avatarUrl;
        if (avatarUrl && avatarUrl.startsWith("data:")) {
          const saved = await saveDataUrlToMediaFile(
            {
              dataUrl: avatarUrl,
              ownerUserId: prov.userId,
              purpose: "avatar",
              accessScope: "public",
              originalName: `provider-avatar-${prov.id}`,
            },
            tx,
          );
          if (saved) avatarUrl = saved.url;
        }

        let docPreview = prov.documentPreview ?? null;
        if (docPreview && docPreview.startsWith("data:")) {
          const saved = await saveDataUrlToMediaFile(
            {
              dataUrl: docPreview,
              ownerUserId: prov.userId,
              purpose: "provider_document",
              accessScope: "restricted",
              originalName: prov.documentName,
            },
            tx,
          );
          if (saved) docPreview = saved.url;
        }

        await tx.execute(
          `INSERT INTO providers (
            id, user_id, display_name, category_id, specialty, experience_years, hourly_rate,
            service_area, bio, avatar_url, rating, review_count, available, verification_status,
            rejection_reason, document_name, document_type, document_preview, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)`,
          [
            prov.id,
            prov.userId,
            prov.displayName,
            prov.categoryId,
            prov.specialty,
            prov.experienceYears,
            prov.hourlyRate,
            prov.serviceArea,
            prov.bio,
            avatarUrl,
            prov.rating,
            prov.reviewCount,
            Boolean(prov.available),
            prov.verificationStatus,
            prov.rejectionReason ?? null,
            prov.documentName,
            prov.documentType,
            docPreview,
            prov.updatedAt,
          ],
        );
      }

      for (const srv of sourceState!.services) {
        let srvImage = srv.image;
        if (srvImage && srvImage.startsWith("data:")) {
          const saved = await saveDataUrlToMediaFile(
            {
              dataUrl: srvImage,
              ownerUserId: "system",
              purpose: "service_image",
              accessScope: "public",
              originalName: `service-${srv.id}`,
            },
            tx,
          );
          if (saved) srvImage = saved.url;
        }
        await tx.execute(
          `INSERT INTO services (
            id, category_id, provider_id, location, name, price, unit, duration_hours,
            rating, review_count, description, image, active, add_ons_json
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
          [
            srv.id,
            srv.categoryId,
            srv.providerId ?? null,
            srv.location ?? null,
            srv.name,
            srv.price,
            srv.unit,
            srv.durationHours,
            srv.rating,
            srv.reviewCount,
            srv.description,
            srvImage,
            Boolean(srv.active),
            JSON.stringify(srv.addOns ?? []),
          ],
        );
      }

      for (const order of sourceState!.orders) {
        let proofUrl = order.completionProofUrl ?? null;
        if (proofUrl && proofUrl.startsWith("data:")) {
          const saved = await saveDataUrlToMediaFile(
            {
              dataUrl: proofUrl,
              ownerUserId: order.providerId,
              purpose: "completion_proof",
              accessScope: "public",
              originalName: `proof-${order.id}`,
            },
            tx,
          );
          if (saved) proofUrl = saved.url;
        }

        let reviewPhotoUrl = order.reviewPhotoUrl ?? null;
        if (reviewPhotoUrl && reviewPhotoUrl.startsWith("data:")) {
          const saved = await saveDataUrlToMediaFile(
            {
              dataUrl: reviewPhotoUrl,
              ownerUserId: order.customerId,
              purpose: "review_photo",
              accessScope: "public",
              originalName: `review-${order.id}`,
            },
            tx,
          );
          if (saved) reviewPhotoUrl = saved.url;
        }

        await tx.execute(
          `INSERT INTO orders (
            id, customer_id, customer_name, customer_phone, provider_id, provider_name,
            service_id, service_name, category_id, booking_date, time_period, time_slot, hours,
            address, location_coords_json, notes, selected_add_ons_json, base_subtotal,
            add_ons_subtotal, platform_fee, total_amount, payment_method, status, rejection_reason,
            completion_proof_url, completion_note, completed_at, rating_given, review_comment,
            review_photo_url, created_at, updated_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17,
            $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32
          )`,
          [
            order.id,
            order.customerId,
            order.customerName,
            order.customerPhone,
            order.providerId,
            order.providerName,
            order.serviceId,
            order.serviceName,
            order.categoryId,
            order.bookingDate,
            order.timePeriod,
            order.timeSlot,
            order.hours,
            order.address,
            order.locationCoords ? JSON.stringify(order.locationCoords) : null,
            order.notes ?? "",
            JSON.stringify(order.selectedAddOns ?? []),
            order.baseSubtotal,
            order.addOnsSubtotal,
            order.platformFee,
            order.totalAmount,
            order.paymentMethod,
            order.status,
            order.rejectionReason ?? null,
            proofUrl,
            order.completionNote ?? null,
            order.completedAt ?? null,
            order.ratingGiven ?? null,
            order.reviewComment ?? null,
            reviewPhotoUrl,
            order.createdAt,
            order.updatedAt,
          ],
        );
      }

      for (const notif of sourceState!.notifications ?? []) {
        await tx.execute(
          `INSERT INTO notifications (id, user_id, title, message, type, is_read, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            notif.id,
            notif.userId,
            notif.title,
            notif.message,
            notif.type,
            Boolean(notif.read),
            notif.createdAt,
          ],
        );
      }

      for (const chat of sourceState!.providerChats ?? []) {
        await tx.execute(
          `INSERT INTO provider_chats (
            id, provider_id, sender_role, sender_user_id, sender_name, message, created_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            chat.id,
            chat.providerId,
            chat.senderRole,
            chat.senderUserId,
            chat.senderName,
            chat.message,
            chat.createdAt,
          ],
        );
      }

      for (const gal of sourceState!.galleryItems ?? []) {
        let galImg = gal.image;
        if (galImg && galImg.startsWith("data:")) {
          const saved = await saveDataUrlToMediaFile(
            {
              dataUrl: galImg,
              ownerUserId: "system",
              purpose: "gallery",
              accessScope: "public",
              originalName: `gallery-${gal.id}`,
            },
            tx,
          );
          if (saved) galImg = saved.url;
        }
        await tx.execute(
          `INSERT INTO gallery_items (
            id, title, category, category_id, caption, image, provider_name, service_name,
            created_at, is_work_documentation
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
          [
            gal.id,
            gal.title,
            gal.category,
            gal.categoryId ?? null,
            gal.caption,
            galImg,
            gal.providerName ?? null,
            gal.serviceName ?? null,
            gal.createdAt ?? new Date().toISOString(),
            Boolean(gal.isWorkDocumentation),
          ],
        );
      }

      if (fs.existsSync(legacySessionsPath)) {
        try {
          const sessions = JSON.parse(
            fs.readFileSync(legacySessionsPath, "utf-8"),
          ) as SessionRecord[];
          const nowMs = Date.now();
          if (Array.isArray(sessions)) {
            for (const sess of sessions) {
              if (sess?.token && sess.expiresAt > nowMs) {
                await tx.execute(
                  `INSERT INTO sessions (token, user_id, role, expires_at, created_at)
                   VALUES ($1, $2, $3, $4, $5)`,
                  [
                    sess.token,
                    sess.userId,
                    sess.role,
                    sess.expiresAt,
                    new Date().toISOString(),
                  ],
                );
              }
            }
          }
        } catch {
          // Ignore corrupt legacy session file
        }
      }

      await this.recordActivity(
        {
          actorUserId: "system",
          actorRole: "system",
          actorName: "Sistem HomeExa",
          action: migratedFromLegacy ? "SYSTEM_MIGRATE_DATA" : "SYSTEM_SEED_DATA",
          entityType: "database",
          entityId: db.getInfo().dialect,
          summary: migratedFromLegacy
            ? `Migrasi data awal dari penyimpanan lokal ke database (${db.getInfo().mode}) selesai.`
            : `Inisialisasi data awal HomeExa ke database (${db.getInfo().mode}) selesai.`,
          metadata: {
            users: sourceState!.users.length,
            providers: sourceState!.providers.length,
            services: sourceState!.services.length,
            orders: sourceState!.orders.length,
          },
        },
        tx,
      );
    });
  }

  toPublicUser(user: StoredUser): PublicUser {
    const { passwordHash: _ph, passwordSalt: _ps, ...publicFields } = user;
    return publicFields;
  }

  async getAdminCredential(): Promise<AdminCredentialRecord | null> {
    await this.init();
    const rows = await db.query<Record<string, unknown>>(
      `SELECT username, email, password_hash, password_salt, claimed_at, password_updated_via_reset
       FROM admin_credentials WHERE id = $1`,
      ["admin-root"],
    );
    const r = rows[0];
    if (!r) return null;
    return {
      username: r.username ? String(r.username) : undefined,
      email: String(r.email),
      passwordHash: String(r.password_hash),
      passwordSalt: String(r.password_salt),
      claimedAt: String(r.claimed_at),
      passwordUpdatedViaReset: Boolean(r.password_updated_via_reset),
    };
  }

  async upsertAdminCredential(cred: AdminCredentialRecord): Promise<void> {
    await this.init();
    const existing = await this.getAdminCredential();
    if (existing) {
      await db.execute(
        `UPDATE admin_credentials
         SET username = $1, email = $2, password_hash = $3, password_salt = $4,
             claimed_at = $5, password_updated_via_reset = $6
         WHERE id = $7`,
        [
          cred.username ?? null,
          cred.email.toLowerCase(),
          cred.passwordHash,
          cred.passwordSalt,
          cred.claimedAt,
          Boolean(cred.passwordUpdatedViaReset),
          "admin-root",
        ],
      );
    } else {
      await db.execute(
        `INSERT INTO admin_credentials (
          id, username, email, password_hash, password_salt, claimed_at, password_updated_via_reset
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          "admin-root",
          cred.username ?? null,
          cred.email.toLowerCase(),
          cred.passwordHash,
          cred.passwordSalt,
          cred.claimedAt,
          Boolean(cred.passwordUpdatedViaReset),
        ],
      );
    }
  }

  async getAdminProfile(): Promise<AdminProfileRecord | null> {
    await this.init();
    const rows = await db.query<Record<string, unknown>>(
      `SELECT username, name, email, phone, address, avatar_url, email_updated_at, created_at
       FROM admin_profiles WHERE id = $1`,
      ["admin-root"],
    );
    const r = rows[0];
    if (!r) return null;
    return {
      username: r.username ? String(r.username) : undefined,
      name: String(r.name),
      email: String(r.email),
      phone: String(r.phone),
      address: String(r.address),
      avatarUrl: r.avatar_url ? String(r.avatar_url) : undefined,
      emailUpdatedAt: r.email_updated_at ? String(r.email_updated_at) : undefined,
      createdAt: String(r.created_at),
    };
  }

  async upsertAdminProfile(profile: AdminProfileRecord): Promise<void> {
    await this.init();
    const existing = await this.getAdminProfile();
    if (existing) {
      await db.execute(
        `UPDATE admin_profiles
         SET username = $1, name = $2, email = $3, phone = $4, address = $5,
             avatar_url = $6, email_updated_at = $7
         WHERE id = $8`,
        [
          profile.username ?? null,
          profile.name,
          profile.email.toLowerCase(),
          profile.phone,
          profile.address,
          profile.avatarUrl ?? null,
          profile.emailUpdatedAt ?? null,
          "admin-root",
        ],
      );
    } else {
      await db.execute(
        `INSERT INTO admin_profiles (
          id, username, name, email, phone, address, avatar_url, email_updated_at, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          "admin-root",
          profile.username ?? null,
          profile.name,
          profile.email.toLowerCase(),
          profile.phone,
          profile.address,
          profile.avatarUrl ?? null,
          profile.emailUpdatedAt ?? null,
          profile.createdAt ?? new Date().toISOString(),
        ],
      );
    }
  }

  async getAdminPublicUser(): Promise<PublicUser> {
    const [profile, cred] = await Promise.all([
      this.getAdminProfile(),
      this.getAdminCredential(),
    ]);
    return {
      id: "admin-root",
      username: profile?.username ?? cred?.username ?? "admin",
      name: profile?.name ?? "Administrator HomeExa",
      email: profile?.email ?? cred?.email ?? "admin@homeexa.id",
      phone: profile?.phone ?? "-",
      address: profile?.address ?? "Kantor Pusat HomeExa",
      avatarUrl: profile?.avatarUrl,
      emailUpdatedAt: profile?.emailUpdatedAt,
      role: "admin",
      createdAt: profile?.createdAt ?? cred?.claimedAt ?? new Date().toISOString(),
    };
  }

  // Users
  async listUsers(): Promise<StoredUser[]> {
    await this.init();
    const rows = await db.query<Record<string, unknown>>(
      `SELECT * FROM users ORDER BY created_at DESC`,
    );
    return rows.map(mapUserRow);
  }

  async findUserById(id: string): Promise<StoredUser | null> {
    await this.init();
    const rows = await db.query<Record<string, unknown>>(
      `SELECT * FROM users WHERE id = $1`,
      [id],
    );
    return rows[0] ? mapUserRow(rows[0]) : null;
  }

  async findUserByIdentifier(identifier: string): Promise<StoredUser | null> {
    await this.init();
    const norm = identifier.trim().toLowerCase();
    const rows = await db.query<Record<string, unknown>>(
      `SELECT * FROM users WHERE LOWER(email) = $1 OR LOWER(username) = $2`,
      [norm, norm],
    );
    return rows[0] ? mapUserRow(rows[0]) : null;
  }

  async isUsernameTaken(username: string, excludeUserId?: string): Promise<boolean> {
    await this.init();
    const norm = username.trim().toLowerCase();
    if (!norm) return false;
    const rows = excludeUserId
      ? await db.query<{ id: string }>(
          `SELECT id FROM users WHERE LOWER(username) = $1 AND id <> $2`,
          [norm, excludeUserId],
        )
      : await db.query<{ id: string }>(
          `SELECT id FROM users WHERE LOWER(username) = $1`,
          [norm],
        );
    return rows.length > 0;
  }

  async isEmailTaken(email: string, excludeUserId?: string): Promise<boolean> {
    await this.init();
    const norm = email.trim().toLowerCase();
    const rows = excludeUserId
      ? await db.query<{ id: string }>(
          `SELECT id FROM users WHERE LOWER(email) = $1 AND id <> $2`,
          [norm, excludeUserId],
        )
      : await db.query<{ id: string }>(
          `SELECT id FROM users WHERE LOWER(email) = $1`,
          [norm],
        );
    return rows.length > 0;
  }

  async createUser(user: StoredUser): Promise<void> {
    await this.init();
    await db.execute(
      `INSERT INTO users (
        id, username, name, email, phone, address, avatar_url, email_updated_at,
        role, customer_status, password_hash, password_salt, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
      [
        user.id,
        user.username ?? null,
        user.name,
        user.email.toLowerCase(),
        user.phone,
        user.address,
        user.avatarUrl ?? null,
        user.emailUpdatedAt ?? null,
        user.role,
        user.customerStatus ?? null,
        user.passwordHash ?? null,
        user.passwordSalt ?? null,
        user.createdAt,
      ],
    );
  }

  async updateUser(user: StoredUser): Promise<void> {
    await this.init();
    await db.execute(
      `UPDATE users
       SET username = $1, name = $2, email = $3, phone = $4, address = $5,
           avatar_url = $6, email_updated_at = $7, customer_status = $8,
           password_hash = $9, password_salt = $10
       WHERE id = $11`,
      [
        user.username ?? null,
        user.name,
        user.email.toLowerCase(),
        user.phone,
        user.address,
        user.avatarUrl ?? null,
        user.emailUpdatedAt ?? null,
        user.customerStatus ?? null,
        user.passwordHash ?? null,
        user.passwordSalt ?? null,
        user.id,
      ],
    );
  }

  // Sessions
  async createSession(userId: string, role: UserRole): Promise<string> {
    await this.init();
    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = Date.now() + 1000 * 60 * 60 * 24 * 30;
    await db.execute(
      `INSERT INTO sessions (token, user_id, role, expires_at, created_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [token, userId, role, expiresAt, new Date().toISOString()],
    );
    return token;
  }

  async getSession(token: string | undefined): Promise<SessionRecord | null> {
    if (!token) return null;
    await this.init();
    const rows = await db.query<Record<string, unknown>>(
      `SELECT token, user_id, role, expires_at FROM sessions WHERE token = $1`,
      [token],
    );
    const r = rows[0];
    if (!r) return null;
    const expiresAt = Number(r.expires_at);
    if (Date.now() > expiresAt) {
      await db.execute(`DELETE FROM sessions WHERE token = $1`, [token]);
      return null;
    }
    return {
      token: String(r.token),
      userId: String(r.user_id),
      role: String(r.role) as UserRole,
      expiresAt,
    };
  }

  async revokeSession(token: string | undefined): Promise<void> {
    if (!token) return;
    await this.init();
    await db.execute(`DELETE FROM sessions WHERE token = $1`, [token]);
  }

  async revokeUserSessions(userId: string): Promise<void> {
    await this.init();
    await db.execute(`DELETE FROM sessions WHERE user_id = $1`, [userId]);
  }

  // Password reset challenges
  async savePasswordResetChallenge(
    challenge: PasswordResetChallengeRecord,
  ): Promise<void> {
    await this.init();
    const email = challenge.email.toLowerCase();
    await db.execute(`DELETE FROM password_reset_challenges WHERE email = $1`, [email]);
    await db.execute(
      `INSERT INTO password_reset_challenges (
        email, target_type, user_id, role, code_hash, code_salt, expires_at, attempts, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        email,
        challenge.targetType,
        challenge.userId,
        challenge.role,
        challenge.codeHash,
        challenge.codeSalt,
        challenge.expiresAt,
        challenge.attempts,
        challenge.createdAt,
      ],
    );
  }

  async getPasswordResetChallenge(
    email: string,
  ): Promise<PasswordResetChallengeRecord | null> {
    await this.init();
    const rows = await db.query<Record<string, unknown>>(
      `SELECT * FROM password_reset_challenges WHERE email = $1`,
      [email.toLowerCase()],
    );
    const r = rows[0];
    if (!r) return null;
    return {
      email: String(r.email),
      targetType: String(r.target_type) as "user" | "admin",
      userId: String(r.user_id),
      role: String(r.role) as "customer" | "provider" | "admin",
      codeHash: String(r.code_hash),
      codeSalt: String(r.code_salt),
      expiresAt: Number(r.expires_at),
      attempts: Number(r.attempts),
      createdAt: String(r.created_at),
    };
  }

  async incrementPasswordResetAttempts(email: string): Promise<number> {
    await this.init();
    const challenge = await this.getPasswordResetChallenge(email);
    const nextAttempts = (challenge?.attempts ?? 0) + 1;
    await db.execute(
      `UPDATE password_reset_challenges SET attempts = $1 WHERE email = $2`,
      [nextAttempts, email.toLowerCase()],
    );
    return nextAttempts;
  }

  async deletePasswordResetChallenge(email: string): Promise<void> {
    await this.init();
    await db.execute(`DELETE FROM password_reset_challenges WHERE email = $1`, [
      email.toLowerCase(),
    ]);
  }

  // Categories
  async listCategories(onlyActive = false): Promise<ServiceCategory[]> {
    await this.init();
    const rows = onlyActive
      ? await db.query<Record<string, unknown>>(
          `SELECT * FROM categories WHERE active = $1`,
          [true],
        )
      : await db.query<Record<string, unknown>>(`SELECT * FROM categories`);
    return rows.map(mapCategoryRow);
  }

  async findCategoryById(id: string): Promise<ServiceCategory | null> {
    await this.init();
    const rows = await db.query<Record<string, unknown>>(
      `SELECT * FROM categories WHERE id = $1`,
      [id],
    );
    return rows[0] ? mapCategoryRow(rows[0]) : null;
  }

  async createCategory(cat: ServiceCategory): Promise<void> {
    await this.init();
    await db.execute(
      `INSERT INTO categories (id, name, slug, summary, active) VALUES ($1, $2, $3, $4, $5)`,
      [cat.id, cat.name, cat.slug, cat.summary, Boolean(cat.active)],
    );
  }

  async updateCategory(cat: ServiceCategory): Promise<void> {
    await this.init();
    await db.execute(
      `UPDATE categories SET name = $1, slug = $2, summary = $3, active = $4 WHERE id = $5`,
      [cat.name, cat.slug, cat.summary, Boolean(cat.active), cat.id],
    );
  }

  // Providers
  async listProviders(): Promise<ProviderProfile[]> {
    await this.init();
    const rows = await db.query<Record<string, unknown>>(
      `SELECT * FROM providers ORDER BY updated_at DESC`,
    );
    return rows.map(mapProviderRow);
  }

  async findProviderById(id: string): Promise<ProviderProfile | null> {
    await this.init();
    const rows = await db.query<Record<string, unknown>>(
      `SELECT * FROM providers WHERE id = $1`,
      [id],
    );
    return rows[0] ? mapProviderRow(rows[0]) : null;
  }

  async findProviderByUserId(userId: string): Promise<ProviderProfile | null> {
    await this.init();
    const rows = await db.query<Record<string, unknown>>(
      `SELECT * FROM providers WHERE user_id = $1`,
      [userId],
    );
    return rows[0] ? mapProviderRow(rows[0]) : null;
  }

  async createProvider(prov: ProviderProfile): Promise<void> {
    await this.init();
    await db.execute(
      `INSERT INTO providers (
        id, user_id, display_name, category_id, specialty, experience_years, hourly_rate,
        service_area, bio, avatar_url, rating, review_count, available, verification_status,
        rejection_reason, document_name, document_type, document_preview, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)`,
      [
        prov.id,
        prov.userId,
        prov.displayName,
        prov.categoryId,
        prov.specialty,
        prov.experienceYears,
        prov.hourlyRate,
        prov.serviceArea,
        prov.bio,
        prov.avatarUrl,
        prov.rating,
        prov.reviewCount,
        Boolean(prov.available),
        prov.verificationStatus,
        prov.rejectionReason ?? null,
        prov.documentName,
        prov.documentType,
        prov.documentPreview ?? null,
        prov.updatedAt,
      ],
    );
  }

  async updateProvider(prov: ProviderProfile): Promise<void> {
    await this.init();
    await db.execute(
      `UPDATE providers
       SET display_name = $1, category_id = $2, specialty = $3, experience_years = $4,
           hourly_rate = $5, service_area = $6, bio = $7, avatar_url = $8, rating = $9,
           review_count = $10, available = $11, verification_status = $12, rejection_reason = $13,
           document_name = $14, document_type = $15, document_preview = $16, updated_at = $17
       WHERE id = $18`,
      [
        prov.displayName,
        prov.categoryId,
        prov.specialty,
        prov.experienceYears,
        prov.hourlyRate,
        prov.serviceArea,
        prov.bio,
        prov.avatarUrl,
        prov.rating,
        prov.reviewCount,
        Boolean(prov.available),
        prov.verificationStatus,
        prov.rejectionReason ?? null,
        prov.documentName,
        prov.documentType,
        prov.documentPreview ?? null,
        prov.updatedAt,
        prov.id,
      ],
    );
  }

  // Services
  async listServices(): Promise<MarketplaceService[]> {
    await this.init();
    const rows = await db.query<Record<string, unknown>>(`SELECT * FROM services`);
    return rows.map(mapServiceRow);
  }

  async findServiceById(id: string): Promise<MarketplaceService | null> {
    await this.init();
    const rows = await db.query<Record<string, unknown>>(
      `SELECT * FROM services WHERE id = $1`,
      [id],
    );
    return rows[0] ? mapServiceRow(rows[0]) : null;
  }

  async createService(srv: MarketplaceService): Promise<void> {
    await this.init();
    await db.execute(
      `INSERT INTO services (
        id, category_id, provider_id, location, name, price, unit, duration_hours,
        rating, review_count, description, image, active, add_ons_json
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
      [
        srv.id,
        srv.categoryId,
        srv.providerId ?? null,
        srv.location ?? null,
        srv.name,
        srv.price,
        srv.unit,
        srv.durationHours,
        srv.rating,
        srv.reviewCount,
        srv.description,
        srv.image,
        Boolean(srv.active),
        JSON.stringify(srv.addOns ?? []),
      ],
    );
  }

  async updateService(srv: MarketplaceService): Promise<void> {
    await this.init();
    await db.execute(
      `UPDATE services
       SET category_id = $1, provider_id = $2, location = $3, name = $4, price = $5,
           unit = $6, duration_hours = $7, rating = $8, review_count = $9, description = $10,
           image = $11, active = $12, add_ons_json = $13
       WHERE id = $14`,
      [
        srv.categoryId,
        srv.providerId ?? null,
        srv.location ?? null,
        srv.name,
        srv.price,
        srv.unit,
        srv.durationHours,
        srv.rating,
        srv.reviewCount,
        srv.description,
        srv.image,
        Boolean(srv.active),
        JSON.stringify(srv.addOns ?? []),
        srv.id,
      ],
    );
  }

  async deleteService(id: string): Promise<void> {
    await this.init();
    await db.execute(`DELETE FROM services WHERE id = $1`, [id]);
  }

  // Orders
  async listOrders(): Promise<BookingOrder[]> {
    await this.init();
    const rows = await db.query<Record<string, unknown>>(
      `SELECT * FROM orders ORDER BY created_at DESC`,
    );
    return rows.map(mapOrderRow);
  }

  async listOrdersByCustomer(customerId: string): Promise<BookingOrder[]> {
    await this.init();
    const rows = await db.query<Record<string, unknown>>(
      `SELECT * FROM orders WHERE customer_id = $1 ORDER BY created_at DESC`,
      [customerId],
    );
    return rows.map(mapOrderRow);
  }

  async listOrdersByProvider(providerId: string): Promise<BookingOrder[]> {
    await this.init();
    const rows = await db.query<Record<string, unknown>>(
      `SELECT * FROM orders WHERE provider_id = $1 ORDER BY created_at DESC`,
      [providerId],
    );
    return rows.map(mapOrderRow);
  }

  async findOrderById(id: string): Promise<BookingOrder | null> {
    await this.init();
    const rows = await db.query<Record<string, unknown>>(
      `SELECT * FROM orders WHERE id = $1`,
      [id],
    );
    return rows[0] ? mapOrderRow(rows[0]) : null;
  }

  async createOrder(order: BookingOrder): Promise<void> {
    await this.init();
    await db.execute(
      `INSERT INTO orders (
        id, customer_id, customer_name, customer_phone, provider_id, provider_name,
        service_id, service_name, category_id, booking_date, time_period, time_slot, hours,
        address, location_coords_json, notes, selected_add_ons_json, base_subtotal,
        add_ons_subtotal, platform_fee, total_amount, payment_method, status, rejection_reason,
        completion_proof_url, completion_note, completed_at, rating_given, review_comment,
        review_photo_url, created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17,
        $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32
      )`,
      [
        order.id,
        order.customerId,
        order.customerName,
        order.customerPhone,
        order.providerId,
        order.providerName,
        order.serviceId,
        order.serviceName,
        order.categoryId,
        order.bookingDate,
        order.timePeriod,
        order.timeSlot,
        order.hours,
        order.address,
        order.locationCoords ? JSON.stringify(order.locationCoords) : null,
        order.notes ?? "",
        JSON.stringify(order.selectedAddOns ?? []),
        order.baseSubtotal,
        order.addOnsSubtotal,
        order.platformFee,
        order.totalAmount,
        order.paymentMethod,
        order.status,
        order.rejectionReason ?? null,
        order.completionProofUrl ?? null,
        order.completionNote ?? null,
        order.completedAt ?? null,
        order.ratingGiven ?? null,
        order.reviewComment ?? null,
        order.reviewPhotoUrl ?? null,
        order.createdAt,
        order.updatedAt,
      ],
    );
  }

  async updateOrder(order: BookingOrder): Promise<void> {
    await this.init();
    await db.execute(
      `UPDATE orders
       SET provider_id = $1, provider_name = $2, payment_method = $3, status = $4,
           rejection_reason = $5, completion_proof_url = $6, completion_note = $7,
           completed_at = $8, rating_given = $9, review_comment = $10, review_photo_url = $11,
           updated_at = $12
       WHERE id = $13`,
      [
        order.providerId,
        order.providerName,
        order.paymentMethod,
        order.status,
        order.rejectionReason ?? null,
        order.completionProofUrl ?? null,
        order.completionNote ?? null,
        order.completedAt ?? null,
        order.ratingGiven ?? null,
        order.reviewComment ?? null,
        order.reviewPhotoUrl ?? null,
        order.updatedAt,
        order.id,
      ],
    );
  }

  // Notifications
  async listNotificationsByUser(userId: string): Promise<OrderNotification[]> {
    await this.init();
    const rows = await db.query<Record<string, unknown>>(
      `SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC`,
      [userId],
    );
    return rows.map(mapNotificationRow);
  }

  async addNotification(
    userId: string,
    title: string,
    message: string,
    type: OrderNotification["type"],
  ): Promise<OrderNotification> {
    await this.init();
    const entry: OrderNotification = {
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      userId,
      title,
      message,
      type,
      read: false,
      createdAt: new Date().toISOString(),
    };
    await db.execute(
      `INSERT INTO notifications (id, user_id, title, message, type, is_read, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        entry.id,
        entry.userId,
        entry.title,
        entry.message,
        entry.type,
        false,
        entry.createdAt,
      ],
    );
    return entry;
  }

  async markNotificationsRead(userId: string): Promise<void> {
    await this.init();
    await db.execute(`UPDATE notifications SET is_read = $1 WHERE user_id = $2`, [
      true,
      userId,
    ]);
  }

  // Provider <-> Admin chats
  async listProviderChats(providerId?: string): Promise<ProviderAdminMessage[]> {
    await this.init();
    const rows = providerId
      ? await db.query<Record<string, unknown>>(
          `SELECT * FROM provider_chats WHERE provider_id = $1 ORDER BY created_at ASC`,
          [providerId],
        )
      : await db.query<Record<string, unknown>>(
          `SELECT * FROM provider_chats ORDER BY created_at ASC`,
        );
    return rows.map(mapChatRow);
  }

  async countProviderChats(providerId: string): Promise<number> {
    await this.init();
    const rows = await db.query<{ cnt: number | string }>(
      `SELECT COUNT(*) AS cnt FROM provider_chats WHERE provider_id = $1`,
      [providerId],
    );
    return Number(rows[0]?.cnt ?? 0);
  }

  async getProviderChatCountsMap(): Promise<Record<string, number>> {
    await this.init();
    const rows = await db.query<{ provider_id: string; cnt: number | string }>(
      `SELECT provider_id, COUNT(*) AS cnt FROM provider_chats GROUP BY provider_id`,
    );
    const map: Record<string, number> = {};
    for (const row of rows) {
      map[String(row.provider_id)] = Number(row.cnt);
    }
    return map;
  }

  async addProviderChat(entry: ProviderAdminMessage): Promise<void> {
    await this.init();
    await db.execute(
      `INSERT INTO provider_chats (
        id, provider_id, sender_role, sender_user_id, sender_name, message, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        entry.id,
        entry.providerId,
        entry.senderRole,
        entry.senderUserId,
        entry.senderName,
        entry.message,
        entry.createdAt,
      ],
    );
  }

  // Gallery
  async listGalleryItems(): Promise<GalleryDocumentationItem[]> {
    await this.init();
    const rows = await db.query<Record<string, unknown>>(
      `SELECT * FROM gallery_items ORDER BY is_work_documentation DESC, created_at DESC`,
    );
    return rows.map(mapGalleryRow);
  }

  async addGalleryItem(item: GalleryDocumentationItem): Promise<void> {
    await this.init();
    await db.execute(
      `INSERT INTO gallery_items (
        id, title, category, category_id, caption, image, provider_name, service_name,
        created_at, is_work_documentation
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        item.id,
        item.title,
        item.category,
        item.categoryId ?? null,
        item.caption,
        item.image,
        item.providerName ?? null,
        item.serviceName ?? null,
        item.createdAt ?? new Date().toISOString(),
        Boolean(item.isWorkDocumentation),
      ],
    );
  }

  // Activity Audit Logs
  async recordActivity(
    input: {
      actorUserId: string;
      actorRole: ActivityLogEntry["actorRole"];
      actorName: string;
      action: string;
      entityType: string;
      entityId: string;
      summary: string;
      metadata?: Record<string, unknown>;
    },
    executor?: SqlExecutor,
  ): Promise<ActivityLogEntry> {
    const entry: ActivityLogEntry = {
      id: `act-${crypto.randomUUID().slice(0, 12)}`,
      actorUserId: input.actorUserId,
      actorRole: input.actorRole,
      actorName: input.actorName,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      summary: input.summary,
      metadata: input.metadata,
      createdAt: new Date().toISOString(),
    };
    const runner = executor ?? db;
    if (!executor) {
      await this.init();
    }
    await runner.execute(
      `INSERT INTO activity_logs (
        id, actor_user_id, actor_role, actor_name, action, entity_type, entity_id,
        summary, metadata_json, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        entry.id,
        entry.actorUserId,
        entry.actorRole,
        entry.actorName,
        entry.action,
        entry.entityType,
        entry.entityId,
        entry.summary,
        entry.metadata ? JSON.stringify(entry.metadata) : null,
        entry.createdAt,
      ],
    );
    return entry;
  }

  async listActivityLogs(options?: {
    role?: string;
    action?: string;
    query?: string;
    limit?: number;
  }): Promise<ActivityLogEntry[]> {
    await this.init();
    const limit = Math.min(Math.max(Number(options?.limit ?? 150), 1), 500);
    const rows = await db.query<Record<string, unknown>>(
      `SELECT * FROM activity_logs ORDER BY created_at DESC LIMIT $1`,
      [limit],
    );
    let logs = rows.map(mapActivityLogRow);
    if (options?.role && options.role !== "all") {
      logs = logs.filter((l) => l.actorRole === options.role);
    }
    if (options?.action && options.action !== "all") {
      logs = logs.filter((l) => l.action === options.action);
    }
    if (options?.query && options.query.trim()) {
      const q = options.query.trim().toLowerCase();
      logs = logs.filter(
        (l) =>
          l.summary.toLowerCase().includes(q) ||
          l.actorName.toLowerCase().includes(q) ||
          l.entityId.toLowerCase().includes(q) ||
          l.action.toLowerCase().includes(q),
      );
    }
    return logs;
  }

  async getStorageSummary(): Promise<StorageSummary> {
    await this.init();
    const info = db.getInfo();
    const fileRows = await db.query<{
      cnt: number | string;
      orig: number | string;
      stored: number | string;
    }>(
      `SELECT COUNT(*) AS cnt, COALESCE(SUM(original_bytes), 0) AS orig, COALESCE(SUM(stored_bytes), 0) AS stored FROM media_files`,
    );
    const logRows = await db.query<{ cnt: number | string }>(
      `SELECT COUNT(*) AS cnt FROM activity_logs`,
    );
    return {
      dialect: info.dialect,
      mode: info.mode,
      externalConnected: info.externalConnected,
      totalFiles: Number(fileRows[0]?.cnt ?? 0),
      totalOriginalBytes: Number(fileRows[0]?.orig ?? 0),
      totalStoredBytes: Number(fileRows[0]?.stored ?? 0),
      totalActivityLogs: Number(logRows[0]?.cnt ?? 0),
    };
  }
}

export const repo = new MarketplaceRepository();
export { hashSecret };
