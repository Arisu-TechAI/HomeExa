import crypto from "crypto";
import fs from "fs";
import path from "path";
import { APP_CONFIG } from "../appConfig.js";
import type {
  BookingOrder,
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
  adminCredential?: {
    email: string;
    passwordHash: string;
    passwordSalt: string;
    claimedAt: string;
    passwordUpdatedViaReset?: boolean;
  };
  adminProfile?: {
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

export function hashSecret(secret: string, salt?: string): { hash: string; salt: string } {
  const effectiveSalt = salt ?? crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(secret, effectiveSalt, 64).toString("hex");
  return { hash, salt: effectiveSalt };
}

export function verifySecret(secret: string, expectedHash: string, salt: string): boolean {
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
      name: "Regina Putri",
      email: "regina.putri@homeexa.id",
      phone: "081122334455",
      address: "Kebayoran Baru, Jakarta Selatan",
      role: "provider",
      createdAt: now,
    },
    {
      id: "prov-user-tanya",
      name: "Tanya Larasati",
      email: "tanya.larasati@homeexa.id",
      phone: "081233445566",
      address: "Menteng, Jakarta Pusat",
      role: "provider",
      createdAt: now,
    },
    {
      id: "prov-user-bagas",
      name: "Bagas Santoso",
      email: "bagas.santoso@homeexa.id",
      phone: "081566778899",
      address: "Pondok Indah, Jakarta Selatan",
      role: "provider",
      createdAt: now,
    },
    {
      id: "prov-user-hendra",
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

  return {
    users,
    providers,
    categories,
    services,
    orders,
    notifications,
    providerChats,
  };
}

class MarketplaceStore {
  private state: StoreState;
  private sessions = new Map<string, SessionRecord>();

  constructor() {
    this.state = this.loadFromDisk();
  }

  private loadFromDisk(): StoreState {
    try {
      if (fs.existsSync(STORE_PATH)) {
        const raw = fs.readFileSync(STORE_PATH, "utf-8");
        const parsed = JSON.parse(raw) as StoreState;
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.services)) {
          const configImagesById = new Map(APP_CONFIG.products.map((p) => [p.id, p.image]));
          const configCategoriesById = new Map(APP_CONFIG.categories.map((c) => [c.id, c.name]));
          let synced = false;
          for (const srv of parsed.services) {
            const targetImage = configImagesById.get(srv.id);
            if (targetImage && srv.image?.startsWith("/src/assets/images/service_")) {
              srv.image = targetImage;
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
      expiresAt: Date.now() + 1000 * 60 * 60 * 24,
    });
    return token;
  }

  getSession(token: string | undefined): SessionRecord | null {
    if (!token) return null;
    const record = this.sessions.get(token);
    if (!record) return null;
    if (Date.now() > record.expiresAt) {
      this.sessions.delete(token);
      return null;
    }
    return record;
  }

  revokeSession(token: string | undefined): void {
    if (token) {
      this.sessions.delete(token);
    }
  }

  revokeUserSessions(userId: string): void {
    for (const [token, session] of this.sessions.entries()) {
      if (session.userId === userId) {
        this.sessions.delete(token);
      }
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
