import bcrypt from "bcryptjs";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { APP_CONFIG } from "../appConfig.js";
import type {
  BookingOrder,
  GalleryDocumentationItem,
  MarketplaceService,
  OrderNotification,
  ProviderAdminMessage,
  ProviderProfile,
  PublicUser,
  ServiceCategory,
  UserRole,
} from "../src/types/marketplace.js";

export interface StoredUser extends PublicUser {
  passwordHash?: string;
  passwordSalt?: string;
}

export interface SessionRecord {
  token: string;
  userId: string;
  role: UserRole;
  expiresAt: number;
}

export interface StoreState {
  users: StoredUser[];
  providers: ProviderProfile[];
  categories: ServiceCategory[];
  services: MarketplaceService[];
  orders: BookingOrder[];
  notifications: OrderNotification[];
  providerChats: ProviderAdminMessage[];
  galleryItems?: GalleryDocumentationItem[];
  adminCredential?: {
    username?: string;
    email: string;
    passwordHash: string;
    passwordSalt: string;
    claimedAt: string;
    passwordUpdatedViaReset?: boolean;
  };
  adminProfile?: {
    username?: string;
    name: string;
    email: string;
    phone: string;
    address: string;
    avatarUrl?: string;
    emailUpdatedAt?: string;
    createdAt?: string;
  };
}

const DATA_DIR = path.resolve(process.cwd(), ".data");
const STORE_PATH = path.join(DATA_DIR, "homeexa-store.json");
const SESSIONS_PATH = path.join(DATA_DIR, "homeexa-sessions.json");

export function hashSecret(secret: string, salt?: string): { hash: string; salt: string } {
  if (salt) {
    const hash = crypto.scryptSync(secret, salt, 64).toString("hex");
    return { hash, salt };
  }
  return { hash: bcrypt.hashSync(secret, 10), salt: "" };
}

export function verifySecret(secret: string, expectedHash: string, salt: string): boolean {
  if (!expectedHash) return false;
  if (expectedHash.startsWith("$2")) {
    return bcrypt.compareSync(secret, expectedHash);
  }
  if (!salt) return false;
  const { hash } = hashSecret(secret, salt);
  const a = Buffer.from(hash, "hex");
  const b = Buffer.from(expectedHash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function createSeedState(): StoreState {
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

  const categories: ServiceCategory[] = APP_CONFIG.categories.map((cat) => ({
    ...cat,
  }));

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

class MarketplaceStore {
  private state: StoreState;
  private sessions = new Map<string, SessionRecord>();

  constructor() {
    this.state = this.loadFromDisk();
    this.loadSessionsFromDisk();
  }

  private loadSessionsFromDisk(): void {
    try {
      if (fs.existsSync(SESSIONS_PATH)) {
        const raw = fs.readFileSync(SESSIONS_PATH, "utf-8");
        const items = JSON.parse(raw) as SessionRecord[];
        if (Array.isArray(items)) {
          const now = Date.now();
          for (const item of items) {
            if (item && item.token && item.expiresAt > now) {
              this.sessions.set(item.token, item);
            }
          }
        }
      }
    } catch {
      // Ignore corrupt session cache
    }
  }

  private persistSessions(): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const now = Date.now();
      const valid = Array.from(this.sessions.values()).filter((s) => s.expiresAt > now);
      fs.writeFileSync(SESSIONS_PATH, JSON.stringify(valid), "utf-8");
    } catch {
      // Ignore write failures
    }
  }

  private loadFromDisk(): StoreState {
    try {
      if (fs.existsSync(STORE_PATH)) {
        const raw = fs.readFileSync(STORE_PATH, "utf-8");
        const parsed = JSON.parse(raw) as StoreState;
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.services)) {
          const configProductsById = new Map(APP_CONFIG.products.map((p) => [p.id, p]));
          const configCategoriesById = new Map(APP_CONFIG.categories.map((c) => [c.id, c.name]));
          const providersById = new Map((parsed.providers ?? []).map((p) => [p.id, p]));
          const legacyReviewCounts = new Set([312, 248, 164, 195]);
          let synced = false;

          for (const srv of parsed.services) {
            const cfgProd = configProductsById.get(srv.id);
            if (cfgProd) {
              if (srv.image?.startsWith("/src/assets/images/service_")) {
                srv.image = cfgProd.image;
                synced = true;
              }
              if (!srv.providerId && cfgProd.providerId) {
                srv.providerId = cfgProd.providerId;
                synced = true;
              }
              if (legacyReviewCounts.has(srv.reviewCount)) {
                srv.reviewCount = cfgProd.reviewCount;
                synced = true;
              }
            }
            if (!srv.location || !srv.location.trim()) {
              const linkedProvider = srv.providerId ? providersById.get(srv.providerId) : undefined;
              const resolvedLoc =
                linkedProvider?.serviceArea || cfgProd?.location || "Jabodetabek";
              srv.location = resolvedLoc;
              synced = true;
            }
          }

          if (Array.isArray(parsed.categories)) {
            for (const cat of parsed.categories) {
              const targetName = configCategoriesById.get(cat.id);
              if (targetName && cat.name !== targetName) {
                cat.name = targetName;
                synced = true;
              }
            }
          }

          if (!Array.isArray(parsed.providerChats)) {
            parsed.providerChats = [];
            synced = true;
          }

          const seedOrder = (parsed.orders ?? []).find((o) => o.id === "HX-2026-1041");
          if (seedOrder && seedOrder.status === "completed" && !seedOrder.completionProofUrl) {
            seedOrder.completionProofUrl = "/assets/aistudio/Gambar_1_090f4dfa.jpeg";
            seedOrder.completionNote =
              "Area ruang keluarga, kaca jendela, dan balkon selesai dibersihkan menyeluruh.";
            seedOrder.completedAt = seedOrder.completedAt || seedOrder.updatedAt;
            synced = true;
          }

          if (!Array.isArray(parsed.galleryItems) || parsed.galleryItems.length === 0) {
            const baseGallery: GalleryDocumentationItem[] = APP_CONFIG.gallery.map((item) => ({
              ...item,
              isWorkDocumentation: false,
            }));
            const orderDocs: GalleryDocumentationItem[] = (parsed.orders ?? [])
              .filter((o) => o.status === "completed" && o.completionProofUrl)
              .map((o) => ({
                id: `gal-doc-${o.id}`,
                title: `${o.serviceName} · ${o.providerName}`,
                category:
                  configCategoriesById.get(o.categoryId) ?? "Dokumentasi Layanan",
                categoryId: o.categoryId,
                caption:
                  o.completionNote ||
                  `Dokumentasi hasil pengerjaan pesanan ${o.id} oleh ${o.providerName}.`,
                image: o.completionProofUrl!,
                providerName: o.providerName,
                serviceName: o.serviceName,
                createdAt: o.completedAt || o.updatedAt,
                isWorkDocumentation: true,
              }));
            parsed.galleryItems = [...orderDocs, ...baseGallery];
            synced = true;
          } else if (
            seedOrder?.completionProofUrl &&
            !parsed.galleryItems.some((g) => g.id === "gal-doc-HX-2026-1041")
          ) {
            parsed.galleryItems.unshift({
              id: `gal-doc-${seedOrder.id}`,
              title: `${seedOrder.serviceName} · ${seedOrder.providerName}`,
              category: configCategoriesById.get(seedOrder.categoryId) ?? "Kebersihan Rumah",
              categoryId: seedOrder.categoryId,
              caption:
                seedOrder.completionNote ||
                `Dokumentasi hasil pengerjaan pesanan ${seedOrder.id} oleh ${seedOrder.providerName}.`,
              image: seedOrder.completionProofUrl,
              providerName: seedOrder.providerName,
              serviceName: seedOrder.serviceName,
              createdAt: seedOrder.completedAt || seedOrder.updatedAt,
              isWorkDocumentation: true,
            });
            synced = true;
          }

          if (synced) {
            this.persist(parsed);
          }
          return parsed;
        }
      }
    } catch {
      // Fallback to fresh seed if store is corrupted
    }
    const seeded = createSeedState();
    this.persist(seeded);
    return seeded;
  }

  private persist(nextState: StoreState = this.state): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(STORE_PATH, JSON.stringify(nextState, null, 2), "utf-8");
    } catch {
      // Ignore write failure in read-only environments while keeping in-memory state active
    }
  }

  getState(): StoreState {
    return this.state;
  }

  save(): void {
    this.persist(this.state);
  }

  toPublicUser(user: StoredUser): PublicUser {
    const { passwordHash: _ph, passwordSalt: _ps, ...publicFields } = user;
    return publicFields;
  }

  getAdminPublicUser(): PublicUser {
    const profile = this.state.adminProfile;
    const cred = this.state.adminCredential;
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

  createSession(userId: string, role: UserRole): string {
    const token = crypto.randomBytes(32).toString("hex");
    this.sessions.set(token, {
      token,
      userId,
      role,
      expiresAt: Date.now() + 1000 * 60 * 60 * 24 * 30,
    });
    this.persistSessions();
    return token;
  }

  getSession(token: string | undefined): SessionRecord | null {
    if (!token) return null;
    const record = this.sessions.get(token);
    if (!record) return null;
    if (Date.now() > record.expiresAt) {
      this.sessions.delete(token);
      this.persistSessions();
      return null;
    }
    return record;
  }

  revokeSession(token: string | undefined): void {
    if (token) {
      this.sessions.delete(token);
      this.persistSessions();
    }
  }

  revokeUserSessions(userId: string): void {
    let changed = false;
    for (const [token, session] of this.sessions.entries()) {
      if (session.userId === userId) {
        this.sessions.delete(token);
        changed = true;
      }
    }
    if (changed) {
      this.persistSessions();
    }
  }

  addNotification(
    userId: string,
    title: string,
    message: string,
    type: OrderNotification["type"],
  ): OrderNotification {
    const entry: OrderNotification = {
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      userId,
      title,
      message,
      type,
      read: false,
      createdAt: new Date().toISOString(),
    };
    this.state.notifications.unshift(entry);
    this.save();
    return entry;
  }
}

export const store = new MarketplaceStore();
