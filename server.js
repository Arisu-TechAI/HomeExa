// server.ts
import { GoogleGenAI } from "@google/genai";
import crypto2 from "crypto";
import "dotenv/config";
import express from "express";
import fs2 from "fs";
import path2 from "path";
import { fileURLToPath } from "url";

// appConfig.js
var APP_CONFIG = {
  brandName: "HomeExa",
  businessType: "Platform marketplace digital",
  tagline: "Smart Solutions for Every Home",
  description: "Platform marketplace digital yang menghubungkan pelanggan dengan penyedia berbagai jasa rumah tangga secara praktis dan mudah.",
  themeColor: {
    primary: "#6cddff",
    // Light Cyan
    primaryStrong: "#00B4F0",
    // High Contrast Sky Cyan
    accent: "#fcfdff",
    // Ghost White
    bgLight: "#FAF8F5"
    // Warm Neutral Ivory
  },
  contact: {
    whatsapp: "0812345678910",
    email: "homeexa@ac.id",
    address: "Jl. Sambaliung No. 9, Sempaja Selatan, Kec. Samarinda Utara, Kota Samarinda, Kalimantan Timur"
  },
  heroImage: "/assets/images/hero_sinta_homeexa.jpg",
  categories: [
    {
      id: "home-cleaning",
      name: "Home Cleaning",
      slug: "home-cleaning",
      summary: "Perawatan kebersihan menyeluruh untuk ruang tamu, kamar tidur, dapur, dan kamar mandi.",
      active: true
    },
    {
      id: "ac-maintenance",
      name: "Service & Maintenance",
      slug: "ac-maintenance",
      summary: "Servis berkala, cuci AC split, isi freon, dan diagnosa perangkat rumah tangga.",
      active: true
    },
    {
      id: "balcony-garden",
      name: "Teras & Luar Ruangan",
      slug: "balcony-garden",
      summary: "Pembersihan teras, kaca balkon, dan penataan area taman apartemen maupun rumah.",
      active: true
    },
    {
      id: "ironing-laundry",
      name: "Laundry",
      slug: "ironing-laundry",
      summary: "Setrika uap presisi, pelipatan pakaian rapi, dan perawatan tekstil rumah tangga.",
      active: true
    }
  ],
  products: [
    {
      id: "srv-home-cleaning",
      categoryId: "home-cleaning",
      providerId: "prov-regina",
      location: "Jakarta Selatan & Pusat",
      name: "Signature Home Cleaning",
      price: 12e4,
      unit: "jam",
      durationHours: 2,
      rating: 4.9,
      reviewCount: 18,
      description: "Pembersihan menyeluruh ruang keluarga, kamar tidur, kaca jendela, dan sanitasi permukaan sentuh dengan peralatan ramah lingkungan.",
      image: "/assets/aistudio/Gambar_1_090f4dfa.jpeg",
      addOns: [
        { id: "addon-balcony", name: "Balcony Cleaning", price: 65e3 },
        { id: "addon-fridge", name: "Inside Fridge & Oven", price: 55e3 },
        { id: "addon-ironing", name: "Ironing & Folding (1 Jam)", price: 6e4 }
      ]
    },
    {
      id: "srv-ac-maintenance",
      categoryId: "ac-maintenance",
      providerId: "prov-bagas",
      location: "Jabodetabek",
      name: "Precision AC Maintenance",
      price: 145e3,
      unit: "unit",
      durationHours: 1,
      rating: 4.8,
      reviewCount: 15,
      description: "Pencucian unit indoor dan outdoor bertekanan terukur, pengecekan tekanan refrigeran, dan sterilisasi filter udara.",
      image: "/assets/aistudio/gambar_2_8c3bc53d.jpeg",
      addOns: [
        { id: "addon-freon", name: "Top-Up Refrigerant R32", price: 95e3 },
        { id: "addon-drain", name: "Pembersihan Pipa Pembuangan", price: 45e3 }
      ]
    },
    {
      id: "srv-balcony-care",
      categoryId: "balcony-garden",
      providerId: "prov-hendra",
      location: "Jakarta Barat & Tangerang Selatan",
      name: "Balcony & Glass Detailing",
      price: 135e3,
      unit: "jam",
      durationHours: 2,
      rating: 4.9,
      reviewCount: 12,
      description: "Pembersihan kaca geser, lantai dek kayu atau keramik balkon, serta perapian area tanaman hias agar kembali asri.",
      image: "/assets/aistudio/gambar_6_ed9639c9.jpeg",
      addOns: [
        { id: "addon-plant-care", name: "Nutrisi & Pemangkasan Tanaman", price: 5e4 },
        { id: "addon-glass-coat", name: "Anti-Rain Glass Coating", price: 7e4 }
      ]
    },
    {
      id: "srv-ironing-folding",
      categoryId: "ironing-laundry",
      providerId: "prov-tanya",
      location: "Jakarta Pusat & Selatan",
      name: "Executive Ironing & Folding",
      price: 11e4,
      unit: "jam",
      durationHours: 2,
      rating: 4.8,
      reviewCount: 14,
      description: "Layanan setrika uap di rumah untuk kemeja kerja, linen, dan pakaian keluarga dengan teknik pelipatan standar hotel.",
      image: "/assets/aistudio/gambar_3_e825938a.jpeg",
      addOns: [
        { id: "addon-wardrobe", name: "Penataan Lemari Pakaian", price: 6e4 },
        { id: "addon-steam-curtain", name: "Steaming Tirai Ruang Tamu", price: 85e3 }
      ]
    }
  ],
  gallery: [
    {
      id: "gal-1",
      title: "Living Space Sanitization",
      category: "Home Cleaning",
      caption: "Pembersihan detail meja kayu, sofa, dan jendela panoramik dengan standar higienis tinggi.",
      image: "/assets/aistudio/Gambar_1_090f4dfa.jpeg"
    },
    {
      id: "gal-2",
      title: "Climate System Calibration",
      category: "Service & Maintenance",
      caption: "Teknisi bersertifikat memeriksa suhu keluaran dan kebersihan evaporator AC hunian modern.",
      image: "/assets/aistudio/gambar_2_8c3bc53d.jpeg"
    },
    {
      id: "gal-3",
      title: "Terrace & Glass Restoration",
      category: "Teras & Luar Ruangan",
      caption: "Area balkon bebas debu dengan kaca geser jernih dan tata tanaman yang tertata rapi.",
      image: "/assets/aistudio/gambar_6_ed9639c9.jpeg"
    },
    {
      id: "gal-4",
      title: "Garment Steam & Fold",
      category: "Laundry",
      caption: "Pakaian kerja dan handuk keluarga tersusun rapi menggunakan teknik setrika uap aman serat.",
      image: "/assets/aistudio/gambar_3_e825938a.jpeg"
    }
  ],
  testimonials: [
    {
      id: "testi-1",
      name: "Nadia Kusuma",
      role: "Pemilik Apartemen Sudirman Suites",
      rating: 5,
      quote: "Sebelum memakai HomeExa saya kesulitan mencari mitra kebersihan yang tepat waktu. Setelah beralih ke penjadwalan mitra terverifikasi di HomeExa, apartemen selalu bersih rapi dalam 2 jam tanpa perlu mengawasi berulang."
    },
    {
      id: "testi-2",
      name: "Rendra Wijaya",
      role: "Kepala Operasional Keluarga, Kemang",
      rating: 5,
      quote: "Booking servis AC dan pembersihan balkon kini cukup lewat satu form terpadu. Rincian harga transparan sejak awal dan teknisi datang sesuai slot pagi yang dipilih."
    },
    {
      id: "testi-3",
      name: "Clarissa Tan",
      role: "Arsitek Interior, Jakarta Barat",
      rating: 4.9,
      quote: "Fitur pilih profesional favorit sangat membantu karena kami bisa memesan ulang mitra yang sudah memahami material kayu dan marmer di rumah."
    }
  ],
  faq: [
    {
      id: "faq-1",
      question: "Bagaimana HomeExa memverifikasi penyedia jasa rumah tangga?",
      answer: "Setiap calon penyedia jasa wajib mengunggah dokumen identitas, portofolio keahlian, serta melewati proses pemeriksaan dan persetujuan Admin sebelum akun diaktifkan untuk menerima pesanan pelanggan."
    },
    {
      id: "faq-2",
      question: "Apakah pelanggan dapat memilih jadwal dan profesional tertentu?",
      answer: "Ya. Pada form pemesanan, pelanggan dapat memilih tanggal kunjungan, sesi waktu (Pagi, Siang, Malam), layanan tambahan, serta memilih mitra profesional terverifikasi atau opsi Anyone untuk penugasan tercepat."
    },
    {
      id: "faq-3",
      question: "Bagaimana jika pesanan ditolak oleh penyedia jasa atau pembayaran terkendala?",
      answer: "Jika pembayaran gagal, Anda dapat langsung mengulangi pembayaran pada layar checkout. Jika penyedia jasa menolak pesanan, sistem mengirimkan notifikasi instan agar Anda dapat memilih penyedia lain atau membatalkan pesanan."
    }
  ]
};

// server/store.ts
import bcrypt from "bcryptjs";
import crypto from "crypto";
import fs from "fs";
import path from "path";
var DATA_DIR = path.resolve(process.cwd(), ".data");
var STORE_PATH = path.join(DATA_DIR, "homeexa-store.json");
var SESSIONS_PATH = path.join(DATA_DIR, "homeexa-sessions.json");
function hashSecret(secret, salt) {
  if (salt) {
    const hash = crypto.scryptSync(secret, salt, 64).toString("hex");
    return { hash, salt };
  }
  return { hash: bcrypt.hashSync(secret, 10), salt: "" };
}
function verifySecret(secret, expectedHash, salt) {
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
function createSeedState() {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const users = [
    {
      id: "cust-siti",
      username: "siti",
      name: "Siti Rahma",
      email: "siti.rahma@homeexa.id",
      phone: "081288991122",
      address: "Apartemen Pakubuwono View Tower A Lt. 12, Jakarta Selatan",
      role: "customer",
      customerStatus: "active",
      createdAt: now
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
      createdAt: now
    },
    {
      id: "prov-user-regina",
      username: "regina",
      name: "Regina Putri",
      email: "regina.putri@homeexa.id",
      phone: "081122334455",
      address: "Kebayoran Baru, Jakarta Selatan",
      role: "provider",
      createdAt: now
    },
    {
      id: "prov-user-tanya",
      username: "tanya",
      name: "Tanya Larasati",
      email: "tanya.larasati@homeexa.id",
      phone: "081233445566",
      address: "Menteng, Jakarta Pusat",
      role: "provider",
      createdAt: now
    },
    {
      id: "prov-user-bagas",
      username: "bagas",
      name: "Bagas Santoso",
      email: "bagas.santoso@homeexa.id",
      phone: "081566778899",
      address: "Pondok Indah, Jakarta Selatan",
      role: "provider",
      createdAt: now
    },
    {
      id: "prov-user-hendra",
      username: "hendra",
      name: "Hendra Kusuma",
      email: "hendra.kusuma@homeexa.id",
      phone: "081788990011",
      address: "BSD City, Tangerang Selatan",
      role: "provider",
      createdAt: now
    }
  ];
  const providers = [
    {
      id: "prov-regina",
      userId: "prov-user-regina",
      displayName: "Regina Putri",
      categoryId: "home-cleaning",
      specialty: "Deep Home & Apartment Cleaning",
      experienceYears: 5,
      hourlyRate: 12e4,
      serviceArea: "Jakarta Selatan & Pusat",
      bio: "Spesialis perawatan kebersihan interior apartemen dan hunian modern dengan peralatan ramah lingkungan bersertifikat.",
      avatarUrl: "/src/assets/images/provider_portrait_regina_1796803096807.jpg",
      rating: 5,
      reviewCount: 142,
      available: true,
      verificationStatus: "approved",
      documentName: "sertifikat_kebersihan_regina.pdf",
      documentType: "application/pdf",
      updatedAt: now
    },
    {
      id: "prov-tanya",
      userId: "prov-user-tanya",
      displayName: "Tanya Larasati",
      categoryId: "ironing-laundry",
      specialty: "Executive Ironing, Wardrobe & Linen Care",
      experienceYears: 4,
      hourlyRate: 11e4,
      serviceArea: "Jakarta Pusat & Selatan",
      bio: "Berpengalaman menata lemari pakaian keluarga dan menyetrika tekstil halus dengan standar perhotelan.",
      avatarUrl: "/src/assets/images/service_ironing_laundry_1796803097203.jpg",
      rating: 4.8,
      reviewCount: 98,
      available: true,
      verificationStatus: "approved",
      documentName: "sertifikat_garment_tanya.pdf",
      documentType: "application/pdf",
      updatedAt: now
    },
    {
      id: "prov-bagas",
      userId: "prov-user-bagas",
      displayName: "Bagas Santoso",
      categoryId: "ac-maintenance",
      specialty: "Teknisi AC Split & Inverter Bersertifikat",
      experienceYears: 6,
      hourlyRate: 145e3,
      serviceArea: "Jabodetabek",
      bio: "Teknisi pendingin udara bersertifikat BNSP untuk perawatan berkala, pencucian unit, dan kalibrasi refrigeran.",
      avatarUrl: "/src/assets/images/service_ac_maintenance_1796803097457.jpg",
      rating: 4.9,
      reviewCount: 186,
      available: true,
      verificationStatus: "approved",
      documentName: "lisensi_teknisi_bagas.pdf",
      documentType: "application/pdf",
      updatedAt: now
    },
    {
      id: "prov-hendra",
      userId: "prov-user-hendra",
      displayName: "Hendra Kusuma",
      categoryId: "balcony-garden",
      specialty: "Balcony, Glass & Outdoor Detailing",
      experienceYears: 3,
      hourlyRate: 135e3,
      serviceArea: "Jakarta Barat & Tangerang Selatan",
      bio: "Menangani pembersihan kaca balkon, dek kayu, dan perawatan tanaman hias area outdoor apartemen.",
      avatarUrl: "/src/assets/images/service_balcony_cleaning_1796803095807.jpg",
      rating: 4.7,
      reviewCount: 41,
      available: true,
      verificationStatus: "pending_verification",
      documentName: "ktp_dan_sertifikat_hendra.jpg",
      documentType: "image/jpeg",
      updatedAt: now
    }
  ];
  const categories = APP_CONFIG.categories.map((cat) => ({
    ...cat
  }));
  const services = APP_CONFIG.products.map((prod) => ({
    ...prod,
    active: true,
    addOns: prod.addOns.map((a) => ({ ...a }))
  }));
  const orders = [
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
      selectedAddOns: [{ id: "addon-balcony", name: "Balcony Cleaning", price: 65e3 }],
      baseSubtotal: 24e4,
      addOnsSubtotal: 65e3,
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
      updatedAt: now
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
      baseSubtotal: 24e4,
      addOnsSubtotal: 0,
      platformFee: 12e3,
      totalAmount: 252e3,
      paymentMethod: "Virtual Account BCA",
      status: "waiting_provider",
      createdAt: now,
      updatedAt: now
    }
  ];
  const notifications = [
    {
      id: "notif-1",
      userId: "prov-user-regina",
      title: "Pesanan Baru Masuk",
      message: "Dimas Pratama memesan Signature Home Cleaning untuk 2026-12-12 pukul 09:00 am.",
      type: "info",
      read: false,
      createdAt: now
    }
  ];
  const providerChats = [
    {
      id: "pchat-1",
      providerId: "prov-hendra",
      senderRole: "provider",
      senderUserId: "prov-user-hendra",
      senderName: "Hendra Kusuma",
      message: "Halo Admin, saya sudah mengunggah KTP dan sertifikat keahlian untuk layanan Teras & Luar Ruangan. Mohon informasikan jika ada dokumen tambahan yang diperlukan.",
      createdAt: now
    }
  ];
  const galleryItems = [
    {
      id: "gal-doc-HX-2026-1041",
      title: "Signature Home Cleaning \xB7 Regina Putri",
      category: "Kebersihan Rumah",
      categoryId: "home-cleaning",
      caption: "Area ruang keluarga, kaca jendela, dan balkon selesai dibersihkan menyeluruh.",
      image: "/assets/aistudio/Gambar_1_090f4dfa.jpeg",
      providerName: "Regina Putri",
      serviceName: "Signature Home Cleaning",
      createdAt: now,
      isWorkDocumentation: true
    },
    ...APP_CONFIG.gallery.map((item) => ({
      ...item,
      isWorkDocumentation: false,
      createdAt: now
    }))
  ];
  return {
    users,
    providers,
    categories,
    services,
    orders,
    notifications,
    providerChats,
    galleryItems
  };
}
var MarketplaceStore = class {
  constructor() {
    this.sessions = /* @__PURE__ */ new Map();
    this.state = this.loadFromDisk();
    this.loadSessionsFromDisk();
  }
  loadSessionsFromDisk() {
    try {
      if (fs.existsSync(SESSIONS_PATH)) {
        const raw = fs.readFileSync(SESSIONS_PATH, "utf-8");
        const items = JSON.parse(raw);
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
    }
  }
  persistSessions() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const now = Date.now();
      const valid = Array.from(this.sessions.values()).filter((s) => s.expiresAt > now);
      fs.writeFileSync(SESSIONS_PATH, JSON.stringify(valid), "utf-8");
    } catch {
    }
  }
  loadFromDisk() {
    try {
      if (fs.existsSync(STORE_PATH)) {
        const raw = fs.readFileSync(STORE_PATH, "utf-8");
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.services)) {
          const configProductsById = new Map(APP_CONFIG.products.map((p) => [p.id, p]));
          const configCategoriesById = new Map(APP_CONFIG.categories.map((c) => [c.id, c.name]));
          const providersById = new Map((parsed.providers ?? []).map((p) => [p.id, p]));
          const legacyReviewCounts = /* @__PURE__ */ new Set([312, 248, 164, 195]);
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
              const linkedProvider = srv.providerId ? providersById.get(srv.providerId) : void 0;
              const resolvedLoc = linkedProvider?.serviceArea || cfgProd?.location || "Jabodetabek";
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
            seedOrder.completionNote = "Area ruang keluarga, kaca jendela, dan balkon selesai dibersihkan menyeluruh.";
            seedOrder.completedAt = seedOrder.completedAt || seedOrder.updatedAt;
            synced = true;
          }
          if (!Array.isArray(parsed.galleryItems) || parsed.galleryItems.length === 0) {
            const baseGallery = APP_CONFIG.gallery.map((item) => ({
              ...item,
              isWorkDocumentation: false
            }));
            const orderDocs = (parsed.orders ?? []).filter((o) => o.status === "completed" && o.completionProofUrl).map((o) => ({
              id: `gal-doc-${o.id}`,
              title: `${o.serviceName} \xB7 ${o.providerName}`,
              category: configCategoriesById.get(o.categoryId) ?? "Dokumentasi Layanan",
              categoryId: o.categoryId,
              caption: o.completionNote || `Dokumentasi hasil pengerjaan pesanan ${o.id} oleh ${o.providerName}.`,
              image: o.completionProofUrl,
              providerName: o.providerName,
              serviceName: o.serviceName,
              createdAt: o.completedAt || o.updatedAt,
              isWorkDocumentation: true
            }));
            parsed.galleryItems = [...orderDocs, ...baseGallery];
            synced = true;
          } else if (seedOrder?.completionProofUrl && !parsed.galleryItems.some((g) => g.id === "gal-doc-HX-2026-1041")) {
            parsed.galleryItems.unshift({
              id: `gal-doc-${seedOrder.id}`,
              title: `${seedOrder.serviceName} \xB7 ${seedOrder.providerName}`,
              category: configCategoriesById.get(seedOrder.categoryId) ?? "Kebersihan Rumah",
              categoryId: seedOrder.categoryId,
              caption: seedOrder.completionNote || `Dokumentasi hasil pengerjaan pesanan ${seedOrder.id} oleh ${seedOrder.providerName}.`,
              image: seedOrder.completionProofUrl,
              providerName: seedOrder.providerName,
              serviceName: seedOrder.serviceName,
              createdAt: seedOrder.completedAt || seedOrder.updatedAt,
              isWorkDocumentation: true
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
    }
    const seeded = createSeedState();
    this.persist(seeded);
    return seeded;
  }
  persist(nextState = this.state) {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(STORE_PATH, JSON.stringify(nextState, null, 2), "utf-8");
    } catch {
    }
  }
  getState() {
    return this.state;
  }
  save() {
    this.persist(this.state);
  }
  toPublicUser(user) {
    const { passwordHash: _ph, passwordSalt: _ps, ...publicFields } = user;
    return publicFields;
  }
  getAdminPublicUser() {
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
      createdAt: profile?.createdAt ?? cred?.claimedAt ?? (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  createSession(userId, role) {
    const token = crypto.randomBytes(32).toString("hex");
    this.sessions.set(token, {
      token,
      userId,
      role,
      expiresAt: Date.now() + 1e3 * 60 * 60 * 24 * 30
    });
    this.persistSessions();
    return token;
  }
  getSession(token) {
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
  revokeSession(token) {
    if (token) {
      this.sessions.delete(token);
      this.persistSessions();
    }
  }
  revokeUserSessions(userId) {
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
  addNotification(userId, title, message, type) {
    const entry = {
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      userId,
      title,
      message,
      type,
      read: false,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    this.state.notifications.unshift(entry);
    this.save();
    return entry;
  }
};
var store = new MarketplaceStore();

// src/utils/marketplaceRules.ts
var PLATFORM_FEE_RATE = 0.05;
function calculateBookingTotal(unitPrice, hours, selectedAddOns) {
  const safePrice = Math.max(0, Number.isFinite(unitPrice) ? unitPrice : 0);
  const safeHours = Math.max(1, Math.round(Number.isFinite(hours) ? hours : 1));
  const baseSubtotal = safePrice * safeHours;
  const addOnsSubtotal = selectedAddOns.reduce(
    (sum, item) => sum + Math.max(0, Number.isFinite(item.price) ? item.price : 0),
    0
  );
  const platformFee = Math.round((baseSubtotal + addOnsSubtotal) * PLATFORM_FEE_RATE);
  const totalAmount = baseSubtotal + addOnsSubtotal + platformFee;
  return {
    baseSubtotal,
    addOnsSubtotal,
    platformFee,
    totalAmount
  };
}
function validateRegistrationInput(input) {
  const errors = [];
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
    if (input.experienceYears === void 0 || !Number.isFinite(input.experienceYears) || input.experienceYears < 0) {
      errors.push("Pengalaman kerja (tahun) harus berupa angka valid.");
    }
    if (input.hourlyRate === void 0 || !Number.isFinite(input.hourlyRate) || input.hourlyRate < 25e3) {
      errors.push("Tarif jasa minimal Rp 25.000 per sesi/jam.");
    }
    if (!input.documentName || input.documentName.trim().length === 0) {
      errors.push("Dokumen pendukung (KTP/Sertifikat) wajib diunggah.");
    }
  }
  return errors;
}
var VALID_TRANSITIONS = {
  pending_payment: ["waiting_provider", "payment_failed", "cancelled"],
  payment_failed: ["waiting_provider", "payment_failed", "cancelled"],
  waiting_provider: ["accepted", "rejected_by_provider", "cancelled"],
  accepted: ["in_progress", "cancelled"],
  in_progress: ["completed"],
  completed: [],
  rejected_by_provider: ["waiting_provider", "cancelled"],
  cancelled: []
};
function canTransitionOrderStatus(from, to) {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}
function computeAdminMetrics(orders, users, providers, categories) {
  const paidOrders = orders.filter(
    (o) => o.status !== "pending_payment" && o.status !== "payment_failed" && o.status !== "cancelled"
  );
  const totalRevenue = paidOrders.reduce((sum, o) => sum + o.totalAmount, 0);
  const completedOrders = orders.filter((o) => o.status === "completed").length;
  const activeOrders = orders.filter(
    (o) => o.status === "waiting_provider" || o.status === "accepted" || o.status === "in_progress"
  ).length;
  const rejectedOrCancelledOrders = orders.filter(
    (o) => o.status === "rejected_by_provider" || o.status === "cancelled"
  ).length;
  const totalCustomers = users.filter((u) => u.role === "customer").length;
  const approvedProviders = providers.filter(
    (p) => p.verificationStatus === "approved"
  ).length;
  const pendingProviders = providers.filter(
    (p) => p.verificationStatus === "pending_verification"
  ).length;
  const categoryBreakdown = categories.map((cat) => {
    const catOrders = paidOrders.filter((o) => o.categoryId === cat.id);
    return {
      categoryId: cat.id,
      categoryName: cat.name,
      orderCount: catOrders.length,
      revenue: catOrders.reduce((sum, o) => sum + o.totalAmount, 0)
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
    categoryBreakdown
  };
}
var EMAIL_CHANGE_COOLDOWN_MS = 24 * 60 * 60 * 1e3;
function canChangeEmail(emailUpdatedAt, nowMs = Date.now()) {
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
    remainingMs
  };
}
function formatRemainingCooldown(remainingMs) {
  if (remainingMs <= 0) return "sekarang";
  const totalMinutes = Math.ceil(remainingMs / 6e4);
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
function validateProfileUpdateInput(input) {
  const errors = [];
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
function isSafeAvatarUrl(value) {
  if (!value || value.trim() === "") return true;
  const trimmed = value.trim();
  if (trimmed.length > 15e5) return false;
  if ((trimmed.startsWith("/src/assets/images/") || trimmed.startsWith("/assets/aistudio/")) && !trimmed.includes("..")) {
    return /^\/(?:src\/assets\/images|assets\/aistudio)\/[a-zA-Z0-9._-]+$/.test(trimmed);
  }
  return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed);
}
function sanitizeImageDataUrl(value, maxLength = 15e5) {
  if (typeof value !== "string") return void 0;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength) return void 0;
  return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed) ? trimmed : void 0;
}
function sanitizeDocumentPreview(value, maxLength = 28e5) {
  if (typeof value !== "string") return void 0;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength) return void 0;
  const isAllowedDataUrl = /^data:(?:image\/(?:png|jpeg|jpg|webp|gif)|application\/pdf);base64,[A-Za-z0-9+/=]+$/i.test(
    trimmed
  );
  return isAllowedDataUrl ? trimmed : void 0;
}
function sanitizeLocationCoords(input) {
  if (!input || typeof input !== "object") return void 0;
  const candidate = input;
  const lat = Number(candidate.lat);
  const lng = Number(candidate.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return void 0;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return void 0;
  return {
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6))
  };
}
function parseReverseGeocodePayload(payload) {
  if (!payload || typeof payload !== "object") {
    return { formattedAddress: null, placeId: null };
  }
  const data = payload;
  const first = Array.isArray(data.results) ? data.results[0] : void 0;
  if (!first || typeof first !== "object") {
    return { formattedAddress: null, placeId: null };
  }
  const formatted = typeof first.formattedAddress === "string" && first.formattedAddress.trim() ? first.formattedAddress.trim() : typeof first.formatted_address === "string" && first.formatted_address.trim() ? first.formatted_address.trim() : null;
  const placeId = typeof first.placeId === "string" && first.placeId.trim() ? first.placeId.trim() : typeof first.place_id === "string" && first.place_id.trim() ? first.place_id.trim() : null;
  return { formattedAddress: formatted, placeId };
}
function validateProviderChatMessage(message) {
  if (typeof message !== "string") {
    return "Pesan tidak boleh kosong.";
  }
  const trimmed = message.trim();
  if (trimmed.length === 0) {
    return "Pesan tidak boleh kosong.";
  }
  if (trimmed.length > 1e3) {
    return "Pesan maksimal 1.000 karakter.";
  }
  return null;
}

// server.ts
var __dirname = path2.dirname(fileURLToPath(import.meta.url));
var PORT = Number(process.env.PORT) || 3e3;
var IS_PRODUCTION = process.env.NODE_ENV === "production";
var passwordResetChallenges = /* @__PURE__ */ new Map();
function maskEmailAddress(email) {
  const [local, domain] = email.split("@");
  if (!local || !domain) return email;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}
var SESSION_COOKIE_NAME = "homeexa_session";
function extractBearerToken(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) return void 0;
  return authHeader.slice(7).trim();
}
function extractSessionCookie(req) {
  const raw = req.headers.cookie;
  if (!raw) return void 0;
  const parts = raw.split(";");
  for (const part of parts) {
    const eqIdx = part.indexOf("=");
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === SESSION_COOKIE_NAME) {
      return decodeURIComponent(part.slice(eqIdx + 1).trim());
    }
  }
  return void 0;
}
function setSessionCookie(req, res, token) {
  const isHttps = req.secure || req.headers["x-forwarded-proto"] === "https";
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    `Max-Age=${30 * 24 * 60 * 60}`,
    isHttps ? "SameSite=None; Secure" : "SameSite=Lax"
  ];
  res.setHeader("Set-Cookie", attrs.join("; "));
}
function clearSessionCookie(req, res) {
  const isHttps = req.secure || req.headers["x-forwarded-proto"] === "https";
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "Max-Age=0",
    isHttps ? "SameSite=None; Secure" : "SameSite=Lax"
  ];
  res.setHeader("Set-Cookie", attrs.join("; "));
}
function getAuthenticatedContext(req) {
  const token = extractBearerToken(req) || extractSessionCookie(req);
  const session = store.getSession(token);
  if (!session) return null;
  if (session.role === "admin") {
    return {
      session,
      user: store.getAdminPublicUser()
    };
  }
  const user = store.getState().users.find((u) => u.id === session.userId);
  if (!user) return null;
  return { session, user: store.toPublicUser(user) };
}
async function startServer() {
  const app = express();
  app.use(express.json({ limit: "15mb" }));
  app.use(express.urlencoded({ extended: true, limit: "15mb" }));
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, brand: APP_CONFIG.brandName });
  });
  app.get("/api/bootstrap", (_req, res) => {
    const state = store.getState();
    const activeProviders = state.providers.filter(
      (p) => p.verificationStatus === "approved"
    );
    const providerAreaById = new Map(state.providers.map((p) => [p.id, p.serviceArea]));
    const servicesWithLocation = state.services.filter((s) => s.active).map((s) => ({
      ...s,
      location: s.location || (s.providerId ? providerAreaById.get(s.providerId) : void 0) || "Jabodetabek"
    }));
    const completedReviews = state.orders.filter((o) => o.status === "completed" && o.ratingGiven && o.reviewComment).slice(0, 8).map((o) => ({
      id: o.id,
      name: o.customerName,
      role: `${o.serviceName} \xB7 ${o.providerName}`,
      rating: o.ratingGiven ?? 5,
      quote: o.reviewComment ?? "",
      photoUrl: o.reviewPhotoUrl
    }));
    res.json({
      categories: state.categories.filter((c) => c.active),
      services: servicesWithLocation,
      providers: activeProviders,
      reviews: completedReviews,
      galleryItems: state.galleryItems && state.galleryItems.length > 0 ? state.galleryItems : APP_CONFIG.gallery.map((g) => ({ ...g, isWorkDocumentation: false })),
      authConfig: {
        hasEnvAdminPasscode: Boolean(
          process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0
        ),
        adminClaimed: Boolean(state.adminCredential)
      }
    });
  });
  app.post("/api/auth/register", (req, res) => {
    const {
      role,
      username,
      name,
      email,
      phone,
      password,
      address,
      specialty,
      categoryId,
      experienceYears,
      hourlyRate,
      serviceArea,
      bio,
      documentName,
      documentType,
      documentPreview
    } = req.body ?? {};
    if (role !== "customer" && role !== "provider") {
      res.status(400).json({ error: "Jenis akun harus Customer atau Provider." });
      return;
    }
    const errors = validateRegistrationInput({
      role,
      name: String(name ?? ""),
      email: String(email ?? ""),
      phone: String(phone ?? ""),
      password: String(password ?? ""),
      address: String(address ?? ""),
      specialty: specialty ? String(specialty) : void 0,
      categoryId: categoryId ? String(categoryId) : void 0,
      experienceYears: experienceYears !== void 0 ? Number(experienceYears) : void 0,
      hourlyRate: hourlyRate !== void 0 ? Number(hourlyRate) : void 0,
      documentName: documentName ? String(documentName) : void 0
    });
    if (errors.length > 0) {
      res.status(400).json({ error: errors[0], errors });
      return;
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    const cleanUsername = String(username ?? "").trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
    const state = store.getState();
    const existing = state.users.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (existing) {
      res.status(409).json({ error: "Email sudah terdaftar. Silakan masuk melalui halaman Login." });
      return;
    }
    if (cleanUsername) {
      const existingUsername = state.users.find(
        (u) => u.username?.toLowerCase() === cleanUsername
      );
      if (existingUsername) {
        res.status(409).json({ error: "Username sudah digunakan akun lain." });
        return;
      }
    }
    const { hash, salt } = hashSecret(String(password));
    const userId = `usr-${crypto2.randomUUID().slice(0, 8)}`;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const newUser = {
      id: userId,
      username: cleanUsername || void 0,
      name: String(name).trim(),
      email: normalizedEmail,
      phone: String(phone).trim(),
      address: String(address).trim(),
      role,
      customerStatus: role === "customer" ? "active" : void 0,
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: now
    };
    state.users.push(newUser);
    let providerProfile;
    if (role === "provider") {
      const safePreview = sanitizeDocumentPreview(documentPreview);
      providerProfile = {
        id: `prov-${crypto2.randomUUID().slice(0, 8)}`,
        userId,
        displayName: String(name).trim(),
        categoryId: String(categoryId),
        specialty: String(specialty).trim(),
        experienceYears: Number(experienceYears),
        hourlyRate: Number(hourlyRate),
        serviceArea: String(serviceArea || address).trim(),
        bio: String(bio || `${specialty} berpengalaman dan terverifikasi.`).trim(),
        avatarUrl: "/src/assets/images/provider_portrait_regina_1796803096807.jpg",
        rating: 5,
        reviewCount: 0,
        available: true,
        verificationStatus: "pending_verification",
        documentName: String(documentName).trim(),
        documentType: String(documentType || "application/pdf"),
        documentPreview: safePreview,
        updatedAt: now
      };
      state.providers.push(providerProfile);
      store.addNotification(
        userId,
        "Pendaftaran Terkirim",
        "Dokumen dan profil Anda sedang menunggu pemeriksaan Admin HomeExa.",
        "info"
      );
    }
    store.save();
    const token = store.createSession(userId, role);
    setSessionCookie(req, res, token);
    const notifications = state.notifications.filter((n) => n.userId === userId);
    res.status(201).json({
      token,
      user: store.toPublicUser(newUser),
      provider: providerProfile,
      notifications,
      message: role === "customer" ? "Akun Customer berhasil dibuat." : "Pendaftaran Penyedia Jasa terkirim. Data sedang diperiksa Admin.",
      role,
      verificationStatus: providerProfile?.verificationStatus,
      email: normalizedEmail
    });
  });
  app.post("/api/auth/login", (req, res) => {
    const { identifier, email, password } = req.body ?? {};
    const rawIdentifier = String(identifier ?? email ?? "").trim().toLowerCase();
    if (!rawIdentifier || !password) {
      res.status(400).json({ error: "Email/username dan kata sandi wajib diisi." });
      return;
    }
    const state = store.getState();
    const envAdminPass = process.env.ADMIN_PASSCODE?.trim();
    const adminPublicUser = store.getAdminPublicUser();
    const isAdminMatch = rawIdentifier === adminPublicUser.email.toLowerCase() || adminPublicUser.username && rawIdentifier === adminPublicUser.username.toLowerCase() || !state.adminProfile?.email && !state.adminCredential?.email && (rawIdentifier === "admin@homeexa.id" || rawIdentifier === "admin");
    if (isAdminMatch) {
      let adminAuthenticated = false;
      if (state.adminCredential?.passwordUpdatedViaReset) {
        adminAuthenticated = verifySecret(
          String(password),
          state.adminCredential.passwordHash,
          state.adminCredential.passwordSalt
        );
      } else if (envAdminPass && envAdminPass.length > 0) {
        const a = Buffer.from(String(password));
        const b = Buffer.from(envAdminPass);
        adminAuthenticated = a.length === b.length && crypto2.timingSafeEqual(a, b);
      } else if (state.adminCredential) {
        adminAuthenticated = verifySecret(
          String(password),
          state.adminCredential.passwordHash,
          state.adminCredential.passwordSalt
        );
      } else {
        res.status(403).json({
          error: "Akun Admin belum diklaim. Gunakan tab Setup Admin untuk mengatur kata sandi Admin pertama kali."
        });
        return;
      }
      if (!adminAuthenticated) {
        res.status(401).json({ error: "Kredensial Admin tidak sesuai." });
        return;
      }
      const token2 = store.createSession("admin-root", "admin");
      setSessionCookie(req, res, token2);
      res.json({
        token: token2,
        user: store.getAdminPublicUser(),
        notifications: []
      });
      return;
    }
    const user = state.users.find(
      (u) => u.email.toLowerCase() === rawIdentifier || u.username && u.username.toLowerCase() === rawIdentifier
    );
    if (!user || !user.passwordHash) {
      res.status(401).json({
        error: "Email/username atau kata sandi salah."
      });
      return;
    }
    if (!verifySecret(String(password), user.passwordHash, user.passwordSalt ?? "")) {
      res.status(401).json({ error: "Email/username atau kata sandi salah." });
      return;
    }
    if (user.role === "customer" && user.customerStatus === "suspended") {
      res.status(403).json({ error: "Akun Customer Anda sedang dinonaktifkan oleh Admin." });
      return;
    }
    const provider = user.role === "provider" ? state.providers.find((p) => p.userId === user.id) : void 0;
    const token = store.createSession(user.id, user.role);
    setSessionCookie(req, res, token);
    const notifications = state.notifications.filter((n) => n.userId === user.id);
    res.json({
      token,
      user: store.toPublicUser(user),
      provider,
      notifications
    });
  });
  app.post("/api/auth/admin-claim", (req, res) => {
    const state = store.getState();
    const envAdminPass = process.env.ADMIN_PASSCODE?.trim();
    if (envAdminPass && envAdminPass.length > 0) {
      res.status(403).json({
        error: "ADMIN_PASSCODE sudah dikonfigurasi di server. Silakan login menggunakan passcode tersebut."
      });
      return;
    }
    if (state.adminCredential) {
      res.status(409).json({
        error: "Akun Admin sudah diklaim sebelumnya. Silakan login dengan kata sandi Admin Anda."
      });
      return;
    }
    const { username, email, name, password } = req.body ?? {};
    const cleanUsername = String(username || "admin").trim().toLowerCase();
    const cleanEmail = String(email || "admin@homeexa.id").trim().toLowerCase();
    const cleanName = String(name || "Administrator HomeExa").trim();
    const cleanPassword = String(password || "");
    if (cleanPassword.length < 6) {
      res.status(400).json({ error: "Kata sandi Admin minimal 6 karakter." });
      return;
    }
    const { hash, salt } = hashSecret(cleanPassword);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    state.adminCredential = {
      username: cleanUsername,
      email: cleanEmail,
      passwordHash: hash,
      passwordSalt: salt,
      claimedAt: now
    };
    state.adminProfile = {
      username: cleanUsername,
      name: cleanName,
      email: cleanEmail,
      phone: "-",
      address: "Kantor Pusat HomeExa",
      createdAt: now
    };
    store.save();
    const token = store.createSession("admin-root", "admin");
    setSessionCookie(req, res, token);
    res.status(201).json({
      token,
      user: store.getAdminPublicUser(),
      notifications: []
    });
  });
  app.post("/api/auth/demo-session", (req, res) => {
    const { userId } = req.body ?? {};
    const state = store.getState();
    const user = state.users.find(
      (u) => u.id === userId && (u.role === "customer" || u.role === "provider")
    );
    if (!user) {
      res.status(404).json({ error: "Akun pratinjau tidak ditemukan." });
      return;
    }
    if (user.role === "customer" && user.customerStatus === "suspended") {
      res.status(403).json({ error: "Akun Customer sedang dinonaktifkan oleh Admin." });
      return;
    }
    const provider = user.role === "provider" ? state.providers.find((p) => p.userId === user.id) : void 0;
    const token = store.createSession(user.id, user.role);
    setSessionCookie(req, res, token);
    const notifications = state.notifications.filter((n) => n.userId === user.id);
    res.json({
      token,
      user: store.toPublicUser(user),
      provider,
      notifications
    });
  });
  app.post("/api/auth/logout", (req, res) => {
    store.revokeSession(extractBearerToken(req) || extractSessionCookie(req));
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });
  app.get("/api/auth/me", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx) {
      res.status(401).json({ error: "Sesi tidak valid atau telah berakhir." });
      return;
    }
    const state = store.getState();
    const provider = ctx.user.role === "provider" ? state.providers.find((p) => p.userId === ctx.user.id) : void 0;
    const notifications = state.notifications.filter((n) => n.userId === ctx.user.id);
    res.json({ user: ctx.user, provider, notifications });
  });
  app.put("/api/account/profile", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx) {
      res.status(401).json({ error: "Silakan masuk terlebih dahulu untuk memperbarui akun." });
      return;
    }
    const { username, name, email, phone, address, avatarUrl } = req.body ?? {};
    const cleanUsername = typeof username === "string" ? username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "") : void 0;
    const cleanName = String(name ?? "").trim();
    const cleanEmail = String(email ?? "").trim().toLowerCase();
    const cleanPhone = String(phone ?? "").trim();
    const cleanAddress = String(address ?? "").trim();
    const validationErrors = validateProfileUpdateInput({
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      address: cleanAddress,
      role: ctx.user.role
    });
    if (validationErrors.length > 0) {
      res.status(400).json({ error: validationErrors[0], errors: validationErrors });
      return;
    }
    if (avatarUrl !== void 0 && typeof avatarUrl !== "string") {
      res.status(400).json({ error: "Format foto profil tidak valid." });
      return;
    }
    if (typeof avatarUrl === "string" && !isSafeAvatarUrl(avatarUrl)) {
      res.status(400).json({
        error: "Foto profil harus berupa file gambar PNG, JPG, WEBP, atau GIF maksimal 1,5 MB."
      });
      return;
    }
    const state = store.getState();
    const currentEmail = ctx.user.email.toLowerCase();
    const isEmailChanging = cleanEmail !== currentEmail;
    if (cleanUsername) {
      const duplicateUsername = state.users.find(
        (u) => u.id !== ctx.user.id && u.username?.toLowerCase() === cleanUsername
      );
      if (duplicateUsername) {
        res.status(409).json({ error: "Username tersebut sudah digunakan oleh akun lain." });
        return;
      }
    }
    if (isEmailChanging) {
      const cooldown = canChangeEmail(ctx.user.emailUpdatedAt);
      if (!cooldown.allowed) {
        res.status(429).json({
          error: `Email hanya dapat diubah setiap 1x24 jam. Anda dapat mengganti email kembali dalam ${formatRemainingCooldown(cooldown.remainingMs)}.`,
          nextAvailableAt: cooldown.nextAvailableAt
        });
        return;
      }
      const duplicateUser = state.users.find(
        (u) => u.id !== ctx.user.id && u.email.toLowerCase() === cleanEmail
      );
      const adminEmail = store.getAdminPublicUser().email.toLowerCase();
      const collidesWithAdmin = ctx.user.role !== "admin" && cleanEmail === adminEmail;
      if (duplicateUser || collidesWithAdmin) {
        res.status(409).json({ error: "Alamat email tersebut sudah digunakan oleh akun lain." });
        return;
      }
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    if (ctx.user.role === "admin") {
      const baseAdmin = store.getAdminPublicUser();
      state.adminProfile = {
        username: cleanUsername || baseAdmin.username,
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        address: cleanAddress,
        avatarUrl: typeof avatarUrl === "string" ? avatarUrl.trim() || void 0 : baseAdmin.avatarUrl,
        emailUpdatedAt: isEmailChanging ? now : baseAdmin.emailUpdatedAt,
        createdAt: baseAdmin.createdAt
      };
      if (isEmailChanging && state.adminCredential) {
        state.adminCredential.email = cleanEmail;
      }
      if (cleanUsername && state.adminCredential) {
        state.adminCredential.username = cleanUsername;
      }
      store.save();
      res.json({ user: store.getAdminPublicUser() });
      return;
    }
    const user = state.users.find((u) => u.id === ctx.user.id);
    if (!user) {
      res.status(404).json({ error: "Akun pengguna tidak ditemukan." });
      return;
    }
    user.name = cleanName;
    if (cleanUsername !== void 0) {
      user.username = cleanUsername || void 0;
    }
    user.phone = cleanPhone;
    user.address = cleanAddress;
    if (typeof avatarUrl === "string") {
      user.avatarUrl = avatarUrl.trim() || void 0;
    }
    if (isEmailChanging) {
      user.email = cleanEmail;
      user.emailUpdatedAt = now;
    }
    let provider;
    if (user.role === "provider") {
      provider = state.providers.find((p) => p.userId === user.id);
      if (provider) {
        provider.displayName = cleanName;
        if (typeof avatarUrl === "string") {
          provider.avatarUrl = avatarUrl.trim() || "/src/assets/images/provider_portrait_regina_1796803096807.jpg";
        }
        provider.updatedAt = now;
      }
    }
    store.save();
    res.json({ user: store.toPublicUser(user), provider });
  });
  app.post("/api/auth/forgot-password/request", (req, res) => {
    const { identifier, email } = req.body ?? {};
    const normalizedIdentifier = String(identifier ?? email ?? "").trim().toLowerCase();
    if (!normalizedIdentifier) {
      res.status(400).json({ error: "Masukkan email atau username akun Anda." });
      return;
    }
    const state = store.getState();
    const adminUser = store.getAdminPublicUser();
    const matchesAdmin = normalizedIdentifier === adminUser.email.toLowerCase() || adminUser.username && normalizedIdentifier === adminUser.username.toLowerCase() || !state.adminProfile?.email && !state.adminCredential?.email && (normalizedIdentifier === "admin@homeexa.id" || normalizedIdentifier === "admin");
    let targetType = "user";
    let userId = "";
    let role = "customer";
    let resolvedEmail = normalizedIdentifier;
    if (matchesAdmin) {
      const envAdminPass = process.env.ADMIN_PASSCODE?.trim();
      if (!state.adminCredential && !(envAdminPass && envAdminPass.length > 0)) {
        res.status(403).json({
          error: "Akun Admin belum diklaim. Gunakan tab Setup Admin untuk membuat kata sandi Admin pertama kali."
        });
        return;
      }
      targetType = "admin";
      userId = "admin-root";
      role = "admin";
      resolvedEmail = adminUser.email.toLowerCase();
    } else {
      const user = state.users.find(
        (u) => u.email.toLowerCase() === normalizedIdentifier || u.username && u.username.toLowerCase() === normalizedIdentifier
      );
      if (!user) {
        res.status(404).json({ error: "Email atau username akun tidak ditemukan di sistem HomeExa." });
        return;
      }
      if (user.role === "customer" && user.customerStatus === "suspended") {
        res.status(403).json({ error: "Akun Customer sedang dinonaktifkan oleh Admin." });
        return;
      }
      targetType = "user";
      userId = user.id;
      role = user.role;
      resolvedEmail = user.email.toLowerCase();
    }
    const verificationCode = String(crypto2.randomInt(1e5, 1e6));
    const { hash, salt } = hashSecret(verificationCode);
    passwordResetChallenges.set(resolvedEmail, {
      targetType,
      userId,
      role,
      email: resolvedEmail,
      codeHash: hash,
      codeSalt: salt,
      expiresAt: Date.now() + 10 * 60 * 1e3,
      attempts: 0
    });
    res.json({
      ok: true,
      role,
      email: resolvedEmail,
      maskedEmail: maskEmailAddress(resolvedEmail),
      previewCode: verificationCode,
      expiresInMinutes: 10
    });
  });
  app.post("/api/auth/forgot-password/reset", (req, res) => {
    const { email, code, newPassword, confirmPassword } = req.body ?? {};
    const normalizedEmail = String(email ?? "").trim().toLowerCase();
    const cleanCode = String(code ?? "").trim();
    const cleanPassword = String(newPassword ?? "");
    const cleanConfirm = String(confirmPassword ?? "");
    if (!normalizedEmail || !cleanCode) {
      res.status(400).json({ error: "Email dan kode verifikasi wajib diisi." });
      return;
    }
    if (cleanPassword.length < 6) {
      res.status(400).json({ error: "Password baru minimal 6 karakter." });
      return;
    }
    if (cleanPassword !== cleanConfirm) {
      res.status(400).json({ error: "Konfirmasi password baru tidak cocok." });
      return;
    }
    const challenge = passwordResetChallenges.get(normalizedEmail);
    if (!challenge) {
      res.status(400).json({
        error: "Permintaan reset password tidak ditemukan. Silakan minta kode verifikasi baru."
      });
      return;
    }
    if (Date.now() > challenge.expiresAt) {
      passwordResetChallenges.delete(normalizedEmail);
      res.status(400).json({
        error: "Kode verifikasi telah kedaluwarsa. Silakan minta kode baru."
      });
      return;
    }
    if (!verifySecret(cleanCode, challenge.codeHash, challenge.codeSalt)) {
      challenge.attempts += 1;
      if (challenge.attempts >= 5) {
        passwordResetChallenges.delete(normalizedEmail);
        res.status(429).json({
          error: "Terlalu banyak percobaan salah. Silakan minta kode verifikasi baru."
        });
        return;
      }
      res.status(400).json({ error: "Kode verifikasi 6 digit tidak sesuai." });
      return;
    }
    const state = store.getState();
    const { hash, salt } = hashSecret(cleanPassword);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    if (challenge.targetType === "admin") {
      const adminUser = store.getAdminPublicUser();
      state.adminCredential = {
        email: adminUser.email,
        passwordHash: hash,
        passwordSalt: salt,
        claimedAt: state.adminCredential?.claimedAt ?? now,
        passwordUpdatedViaReset: true
      };
      store.revokeUserSessions("admin-root");
    } else {
      const user = state.users.find((u) => u.id === challenge.userId);
      if (!user) {
        passwordResetChallenges.delete(normalizedEmail);
        res.status(404).json({ error: "Akun pengguna tidak ditemukan." });
        return;
      }
      user.passwordHash = hash;
      user.passwordSalt = salt;
      store.revokeUserSessions(user.id);
    }
    passwordResetChallenges.delete(normalizedEmail);
    store.save();
    res.json({
      ok: true,
      role: challenge.role,
      email: challenge.email,
      message: "Password berhasil diubah. Silakan masuk menggunakan password baru Anda."
    });
  });
  app.post("/api/notifications/read", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx) {
      res.status(401).json({ error: "Silakan login terlebih dahulu." });
      return;
    }
    const state = store.getState();
    state.notifications.forEach((n) => {
      if (n.userId === ctx.user.id) n.read = true;
    });
    store.save();
    res.json({ ok: true });
  });
  app.post("/api/provider/resubmit", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx || ctx.user.role !== "provider") {
      res.status(403).json({ error: "Akses khusus Penyedia Jasa." });
      return;
    }
    const state = store.getState();
    const provider = state.providers.find((p) => p.userId === ctx.user.id);
    if (!provider) {
      res.status(404).json({ error: "Profil penyedia tidak ditemukan." });
      return;
    }
    const {
      specialty,
      categoryId,
      experienceYears,
      hourlyRate,
      serviceArea,
      bio,
      documentName,
      documentType,
      documentPreview
    } = req.body ?? {};
    if (!specialty || !categoryId || !documentName) {
      res.status(400).json({ error: "Keahlian, kategori, dan dokumen pendukung wajib dilengkapi." });
      return;
    }
    provider.specialty = String(specialty).trim();
    provider.categoryId = String(categoryId);
    provider.experienceYears = Number(experienceYears ?? provider.experienceYears);
    provider.hourlyRate = Number(hourlyRate ?? provider.hourlyRate);
    provider.serviceArea = String(serviceArea || provider.serviceArea).trim();
    provider.bio = String(bio || provider.bio).trim();
    provider.documentName = String(documentName).trim();
    provider.documentType = String(documentType || provider.documentType);
    const safeRevisionPreview = sanitizeDocumentPreview(documentPreview);
    if (safeRevisionPreview) {
      provider.documentPreview = safeRevisionPreview;
    }
    provider.verificationStatus = "pending_verification";
    provider.rejectionReason = void 0;
    provider.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    store.addNotification(
      ctx.user.id,
      "Perbaikan Data Terkirim",
      "Dokumen terbaru Anda telah dikirim ulang ke Admin untuk diverifikasi.",
      "info"
    );
    store.save();
    res.json({ provider });
  });
  app.post("/api/bookings", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx || ctx.user.role !== "customer") {
      res.status(403).json({ error: "Silakan login sebagai Customer untuk membuat pesanan." });
      return;
    }
    const {
      serviceId,
      providerId,
      bookingDate,
      timePeriod,
      timeSlot,
      hours,
      address,
      locationCoords,
      notes,
      selectedAddOnIds,
      paymentMethod
    } = req.body ?? {};
    const state = store.getState();
    const service = state.services.find((s) => s.id === serviceId && s.active);
    if (!service) {
      res.status(404).json({ error: "Layanan tidak ditemukan atau tidak aktif." });
      return;
    }
    const approvedProviders = state.providers.filter(
      (p) => p.verificationStatus === "approved" && p.available
    );
    let chosenProvider = approvedProviders.find((p) => p.id === providerId);
    if (!chosenProvider && providerId === "anyone") {
      chosenProvider = approvedProviders.find((p) => p.categoryId === service.categoryId) ?? approvedProviders[0];
    }
    if (!chosenProvider) {
      res.status(400).json({ error: "Penyedia jasa yang dipilih belum tersedia atau belum terverifikasi." });
      return;
    }
    if (!bookingDate || !timeSlot || !address || String(address).trim().length < 6) {
      res.status(400).json({ error: "Tanggal, jam kunjungan, dan alamat lengkap wajib diisi." });
      return;
    }
    const validPeriods = ["Morning", "Afternoon", "Night"];
    const safePeriod = validPeriods.includes(timePeriod) ? timePeriod : "Morning";
    const addOnIdList = Array.isArray(selectedAddOnIds) ? selectedAddOnIds : [];
    const selectedAddOns = service.addOns.filter((a) => addOnIdList.includes(a.id));
    const safeHours = Math.max(1, Math.min(8, Number(hours) || service.durationHours || 2));
    const breakdown = calculateBookingTotal(service.price, safeHours, selectedAddOns);
    const safeCoords = sanitizeLocationCoords(locationCoords);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const order = {
      id: `HX-${(/* @__PURE__ */ new Date()).getFullYear()}-${Math.floor(1e3 + Math.random() * 9e3)}`,
      customerId: ctx.user.id,
      customerName: ctx.user.name,
      customerPhone: ctx.user.phone,
      providerId: chosenProvider.id,
      providerName: chosenProvider.displayName,
      serviceId: service.id,
      serviceName: service.name,
      categoryId: service.categoryId,
      bookingDate: String(bookingDate),
      timePeriod: safePeriod,
      timeSlot: String(timeSlot),
      hours: safeHours,
      address: String(address).trim(),
      ...safeCoords ? { locationCoords: safeCoords } : {},
      notes: String(notes ?? "").trim(),
      selectedAddOns,
      baseSubtotal: breakdown.baseSubtotal,
      addOnsSubtotal: breakdown.addOnsSubtotal,
      platformFee: breakdown.platformFee,
      totalAmount: breakdown.totalAmount,
      paymentMethod: String(paymentMethod || "QRIS Instan"),
      status: "pending_payment",
      createdAt: now,
      updatedAt: now
    };
    state.orders.unshift(order);
    store.save();
    res.status(201).json({ order });
  });
  app.post("/api/bookings/:id/pay", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx || ctx.user.role !== "customer") {
      res.status(403).json({ error: "Akses ditolak." });
      return;
    }
    const state = store.getState();
    const order = state.orders.find(
      (o) => o.id === req.params.id && o.customerId === ctx.user.id
    );
    if (!order) {
      res.status(404).json({ error: "Pesanan tidak ditemukan." });
      return;
    }
    if (order.status !== "pending_payment" && order.status !== "payment_failed") {
      res.status(400).json({ error: "Pesanan ini tidak dalam status menunggu pembayaran." });
      return;
    }
    const { paymentMethod, simulateFailure } = req.body ?? {};
    if (paymentMethod) {
      order.paymentMethod = String(paymentMethod);
    }
    if (simulateFailure === true) {
      order.status = "payment_failed";
      order.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      store.save();
      res.status(402).json({
        error: "Pembayaran gagal diproses oleh kanal pembayaran. Silakan ulangi pembayaran.",
        order
      });
      return;
    }
    order.status = "waiting_provider";
    order.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    const provider = state.providers.find((p) => p.id === order.providerId);
    if (provider) {
      store.addNotification(
        provider.userId,
        "Pesanan Baru Masuk",
        `${order.customerName} memesan ${order.serviceName} (${order.bookingDate}, ${order.timeSlot}).`,
        "info"
      );
    }
    store.addNotification(
      ctx.user.id,
      "Pembayaran Berhasil",
      `Pesanan ${order.id} telah dibuat dan diteruskan ke ${order.providerName}.`,
      "success"
    );
    store.save();
    res.json({ order });
  });
  app.get("/api/bookings/mine", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx || ctx.user.role !== "customer") {
      res.status(403).json({ error: "Akses khusus Customer." });
      return;
    }
    const orders = store.getState().orders.filter((o) => o.customerId === ctx.user.id);
    res.json({ orders });
  });
  app.post("/api/bookings/:id/reassign", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx || ctx.user.role !== "customer") {
      res.status(403).json({ error: "Akses khusus Customer." });
      return;
    }
    const { providerId } = req.body ?? {};
    const state = store.getState();
    const order = state.orders.find(
      (o) => o.id === req.params.id && o.customerId === ctx.user.id
    );
    if (!order) {
      res.status(404).json({ error: "Pesanan tidak ditemukan." });
      return;
    }
    if (order.status !== "rejected_by_provider") {
      res.status(400).json({ error: "Hanya pesanan yang ditolak penyedia yang dapat dialihkan." });
      return;
    }
    const nextProvider = state.providers.find(
      (p) => p.id === providerId && p.verificationStatus === "approved"
    );
    if (!nextProvider) {
      res.status(404).json({ error: "Penyedia jasa pengganti tidak valid." });
      return;
    }
    order.providerId = nextProvider.id;
    order.providerName = nextProvider.displayName;
    order.status = "waiting_provider";
    order.rejectionReason = void 0;
    order.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    store.addNotification(
      nextProvider.userId,
      "Pesanan Pengalihan Masuk",
      `${order.customerName} memilih Anda untuk ${order.serviceName} pada ${order.bookingDate}.`,
      "info"
    );
    store.save();
    res.json({ order });
  });
  app.patch("/api/bookings/:id/cancel", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx || ctx.user.role !== "customer") {
      res.status(403).json({ error: "Akses khusus Customer." });
      return;
    }
    const state = store.getState();
    const order = state.orders.find(
      (o) => o.id === req.params.id && o.customerId === ctx.user.id
    );
    if (!order) {
      res.status(404).json({ error: "Pesanan tidak ditemukan." });
      return;
    }
    if (!canTransitionOrderStatus(order.status, "cancelled")) {
      res.status(400).json({ error: "Pesanan pada tahap ini tidak dapat dibatalkan." });
      return;
    }
    order.status = "cancelled";
    order.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    store.save();
    res.json({ order });
  });
  app.post("/api/bookings/:id/review", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx || ctx.user.role !== "customer") {
      res.status(403).json({ error: "Akses khusus Customer." });
      return;
    }
    const { rating, comment, photoUrl } = req.body ?? {};
    const numRating = Number(rating);
    if (!Number.isFinite(numRating) || numRating < 1 || numRating > 5) {
      res.status(400).json({ error: "Rating harus bernilai antara 1 hingga 5." });
      return;
    }
    const state = store.getState();
    const order = state.orders.find(
      (o) => o.id === req.params.id && o.customerId === ctx.user.id
    );
    if (!order) {
      res.status(404).json({ error: "Pesanan tidak ditemukan." });
      return;
    }
    if (order.status !== "completed") {
      res.status(400).json({ error: "Penilaian hanya dapat diberikan setelah layanan selesai." });
      return;
    }
    if (order.ratingGiven) {
      res.status(400).json({ error: "Pesanan ini sudah pernah diberi penilaian." });
      return;
    }
    let safePhotoUrl;
    if (typeof photoUrl === "string" && photoUrl.trim().length > 0) {
      safePhotoUrl = sanitizeImageDataUrl(photoUrl);
      if (!safePhotoUrl) {
        res.status(400).json({
          error: "Format foto dokumentasi ulasan tidak valid (gunakan PNG/JPG/WEBP/GIF maks. 1,5 MB)."
        });
        return;
      }
    }
    order.ratingGiven = numRating;
    order.reviewComment = String(comment || "Layanan sangat memuaskan.").trim();
    if (safePhotoUrl) {
      order.reviewPhotoUrl = safePhotoUrl;
    }
    order.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    const provider = state.providers.find((p) => p.id === order.providerId);
    if (provider) {
      const prevCount = Math.max(0, provider.reviewCount);
      const totalScore = provider.rating * prevCount + numRating;
      provider.reviewCount = prevCount + 1;
      provider.rating = Number((totalScore / provider.reviewCount).toFixed(1));
      provider.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    }
    const service = state.services.find((s) => s.id === order.serviceId);
    if (service) {
      const prevSrvCount = Math.max(0, service.reviewCount);
      const totalSrvScore = service.rating * prevSrvCount + numRating;
      service.reviewCount = prevSrvCount + 1;
      service.rating = Number((totalSrvScore / service.reviewCount).toFixed(1));
    }
    store.save();
    res.json({ order, provider, service });
  });
  app.get("/api/provider/dashboard", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx || ctx.user.role !== "provider") {
      res.status(403).json({ error: "Akses khusus Penyedia Jasa." });
      return;
    }
    const state = store.getState();
    const provider = state.providers.find((p) => p.userId === ctx.user.id);
    if (!provider) {
      res.status(404).json({ error: "Profil penyedia jasa tidak ditemukan." });
      return;
    }
    const orders = state.orders.filter((o) => o.providerId === provider.id);
    const services = state.services.filter(
      (s) => s.providerId === provider.id || !s.providerId && s.categoryId === provider.categoryId
    );
    const notifications = state.notifications.filter((n) => n.userId === ctx.user.id);
    const chatCount = (state.providerChats ?? []).filter(
      (m) => m.providerId === provider.id
    ).length;
    res.json({
      provider,
      orders,
      services,
      categories: state.categories.filter((c) => c.active),
      notifications,
      chatCount
    });
  });
  app.put("/api/provider/profile", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx || ctx.user.role !== "provider") {
      res.status(403).json({ error: "Akses khusus Penyedia Jasa." });
      return;
    }
    const state = store.getState();
    const provider = state.providers.find((p) => p.userId === ctx.user.id);
    if (!provider) {
      res.status(404).json({ error: "Profil penyedia tidak ditemukan." });
      return;
    }
    const { displayName, specialty, experienceYears, hourlyRate, serviceArea, bio, available } = req.body ?? {};
    const prevArea = provider.serviceArea;
    if (displayName) provider.displayName = String(displayName).trim();
    if (specialty) provider.specialty = String(specialty).trim();
    if (experienceYears !== void 0) provider.experienceYears = Math.max(0, Number(experienceYears));
    if (hourlyRate !== void 0) provider.hourlyRate = Math.max(25e3, Number(hourlyRate));
    if (serviceArea) provider.serviceArea = String(serviceArea).trim();
    if (bio) provider.bio = String(bio).trim();
    if (typeof available === "boolean") provider.available = available;
    provider.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    if (serviceArea && provider.serviceArea !== prevArea) {
      for (const srv of state.services) {
        if (srv.providerId === provider.id && (!srv.location || srv.location === prevArea)) {
          srv.location = provider.serviceArea;
        }
      }
    }
    store.save();
    res.json({ provider });
  });
  app.post("/api/provider/services", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx || ctx.user.role !== "provider") {
      res.status(403).json({ error: "Akses khusus Penyedia Jasa." });
      return;
    }
    const state = store.getState();
    const provider = state.providers.find((p) => p.userId === ctx.user.id);
    if (!provider || provider.verificationStatus !== "approved") {
      res.status(403).json({ error: "Akun penyedia jasa harus disetujui Admin sebelum menambah layanan." });
      return;
    }
    const { name, categoryId, price, unit, durationHours, description, location, image } = req.body ?? {};
    if (!name || !price || !description) {
      res.status(400).json({ error: "Nama layanan, tarif, dan deskripsi wajib diisi." });
      return;
    }
    const fallbackImageMap = {
      "home-cleaning": "/assets/aistudio/Gambar_1_090f4dfa.jpeg",
      "ac-maintenance": "/assets/aistudio/gambar_2_8c3bc53d.jpeg",
      "balcony-garden": "/assets/aistudio/gambar_6_ed9639c9.jpeg",
      "ironing-laundry": "/assets/aistudio/gambar_3_e825938a.jpeg"
    };
    const chosenCat = String(categoryId || provider.categoryId);
    const catExists = state.categories.some((c) => c.id === chosenCat && c.active);
    if (!catExists) {
      res.status(400).json({ error: "Kategori layanan yang dipilih tidak ditemukan." });
      return;
    }
    const customImage = sanitizeImageDataUrl(image);
    const resolvedLocation = String(location || provider.serviceArea || "").trim();
    if (!resolvedLocation) {
      res.status(400).json({ error: "Lokasi area layanan wajib dicantumkan." });
      return;
    }
    const service = {
      id: `srv-${crypto2.randomUUID().slice(0, 8)}`,
      categoryId: chosenCat,
      providerId: provider.id,
      location: resolvedLocation,
      name: String(name).trim(),
      price: Math.max(25e3, Number(price)),
      unit: String(unit || "jam"),
      durationHours: Math.max(1, Number(durationHours) || 2),
      rating: provider.rating || 5,
      reviewCount: 0,
      description: String(description).trim(),
      image: customImage ?? fallbackImageMap[chosenCat] ?? "/assets/aistudio/Gambar_1_090f4dfa.jpeg",
      active: true,
      addOns: []
    };
    state.services.push(service);
    store.save();
    res.status(201).json({ service });
  });
  app.patch("/api/provider/services/:id", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx || ctx.user.role !== "provider") {
      res.status(403).json({ error: "Akses khusus Penyedia Jasa." });
      return;
    }
    const state = store.getState();
    const provider = state.providers.find((p) => p.userId === ctx.user.id);
    const service = state.services.find((s) => s.id === req.params.id);
    if (!provider || !service) {
      res.status(404).json({ error: "Layanan tidak ditemukan." });
      return;
    }
    if (service.providerId && service.providerId !== provider.id) {
      res.status(403).json({ error: "Anda tidak berhak mengubah layanan penyedia lain." });
      return;
    }
    const { active, price, name, description, categoryId, location, unit, durationHours } = req.body ?? {};
    if (typeof active === "boolean") service.active = active;
    if (price !== void 0) service.price = Math.max(25e3, Number(price));
    if (name) service.name = String(name).trim();
    if (description) service.description = String(description).trim();
    if (categoryId) service.categoryId = String(categoryId);
    if (location !== void 0 && String(location).trim()) {
      service.location = String(location).trim();
    }
    if (unit) service.unit = String(unit).trim();
    if (durationHours !== void 0) service.durationHours = Math.max(1, Number(durationHours));
    store.save();
    res.json({ service });
  });
  app.delete("/api/provider/services/:id", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx || ctx.user.role !== "provider") {
      res.status(403).json({ error: "Akses khusus Penyedia Jasa." });
      return;
    }
    const state = store.getState();
    const provider = state.providers.find((p) => p.userId === ctx.user.id);
    const idx = state.services.findIndex((s) => s.id === req.params.id);
    if (!provider || idx === -1) {
      res.status(404).json({ error: "Layanan tidak ditemukan." });
      return;
    }
    const service = state.services[idx];
    if (service.providerId && service.providerId !== provider.id) {
      res.status(403).json({ error: "Anda tidak berhak menghapus layanan penyedia lain." });
      return;
    }
    state.services.splice(idx, 1);
    store.save();
    res.json({ ok: true, id: req.params.id });
  });
  app.patch("/api/provider/orders/:id", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx || ctx.user.role !== "provider") {
      res.status(403).json({ error: "Akses khusus Penyedia Jasa." });
      return;
    }
    const state = store.getState();
    const provider = state.providers.find((p) => p.userId === ctx.user.id);
    if (!provider) {
      res.status(404).json({ error: "Profil penyedia tidak ditemukan." });
      return;
    }
    if (provider.verificationStatus !== "approved") {
      res.status(403).json({ error: "Akun belum diverifikasi Admin." });
      return;
    }
    const order = state.orders.find(
      (o) => o.id === req.params.id && o.providerId === provider.id
    );
    if (!order) {
      res.status(404).json({ error: "Pesanan tidak ditemukan." });
      return;
    }
    const { nextStatus, rejectionReason, completionProofUrl, completionNote } = req.body ?? {};
    const targetStatus = nextStatus;
    if (!canTransitionOrderStatus(order.status, targetStatus)) {
      res.status(400).json({
        error: `Perubahan status dari ${order.status} ke ${targetStatus} tidak valid.`
      });
      return;
    }
    let safeCompletionProof;
    if (targetStatus === "completed") {
      safeCompletionProof = sanitizeImageDataUrl(completionProofUrl);
      if (!safeCompletionProof) {
        res.status(400).json({
          error: "Mohon unggah foto bukti dokumentasi hasil pekerjaan (PNG/JPG/WEBP maks. 1,5 MB) sebelum menyelesaikan layanan."
        });
        return;
      }
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    order.status = targetStatus;
    order.updatedAt = now;
    if (targetStatus === "rejected_by_provider") {
      const reason = String(rejectionReason || "Jadwal penyedia penuh pada slot ini.").trim();
      order.rejectionReason = reason;
      store.addNotification(
        order.customerId,
        "Pesanan Ditolak Penyedia",
        `Pesanan ${order.id} ditolak oleh ${provider.displayName}: ${reason}. Anda dapat memilih penyedia lain atau membatalkan pesanan.`,
        "warning"
      );
    } else if (targetStatus === "accepted") {
      store.addNotification(
        order.customerId,
        "Pesanan Diterima Provider",
        `${provider.displayName} telah menerima pesanan ${order.id} dan siap hadir sesuai jadwal.`,
        "success"
      );
    } else if (targetStatus === "in_progress") {
      store.addNotification(
        order.customerId,
        "Layanan Sedang Dikerjakan",
        `${provider.displayName} sedang mengerjakan pesanan ${order.id}.`,
        "info"
      );
    } else if (targetStatus === "completed") {
      order.completionProofUrl = safeCompletionProof;
      order.completionNote = String(completionNote ?? "").trim() || `Pengerjaan ${order.serviceName} oleh ${provider.displayName} telah selesai.`;
      order.completedAt = now;
      const catName = state.categories.find((c) => c.id === order.categoryId)?.name ?? "Dokumentasi Layanan";
      if (!Array.isArray(state.galleryItems)) {
        state.galleryItems = [];
      }
      state.galleryItems.unshift({
        id: `gal-doc-${order.id}-${Date.now()}`,
        title: `${order.serviceName} \xB7 ${provider.displayName}`,
        category: catName,
        categoryId: order.categoryId,
        caption: order.completionNote,
        image: safeCompletionProof,
        providerName: provider.displayName,
        serviceName: order.serviceName,
        createdAt: now,
        isWorkDocumentation: true
      });
      store.addNotification(
        order.customerId,
        "Layanan Selesai",
        `Pesanan ${order.id} telah selesai beserta dokumentasi hasil kerja. Silakan berikan penilaian untuk ${provider.displayName}.`,
        "success"
      );
    }
    store.save();
    res.json({ order });
  });
  app.get("/api/admin/overview", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx || ctx.user.role !== "admin") {
      res.status(403).json({ error: "Akses khusus Admin HomeExa." });
      return;
    }
    const state = store.getState();
    const customers = state.users.filter((u) => u.role === "customer").map((u) => store.toPublicUser(u));
    const report = computeAdminMetrics(
      state.orders,
      customers,
      state.providers,
      state.categories
    );
    const providerChatCounts = {};
    for (const msg of state.providerChats ?? []) {
      providerChatCounts[msg.providerId] = (providerChatCounts[msg.providerId] ?? 0) + 1;
    }
    res.json({
      customers,
      providers: state.providers,
      categories: state.categories,
      services: state.services,
      orders: state.orders,
      report,
      providerChatCounts
    });
  });
  app.patch("/api/admin/customers/:id", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx || ctx.user.role !== "admin") {
      res.status(403).json({ error: "Akses khusus Admin." });
      return;
    }
    const state = store.getState();
    const customer = state.users.find(
      (u) => u.id === req.params.id && u.role === "customer"
    );
    if (!customer) {
      res.status(404).json({ error: "Customer tidak ditemukan." });
      return;
    }
    const { customerStatus } = req.body ?? {};
    if (customerStatus !== "active" && customerStatus !== "suspended") {
      res.status(400).json({ error: "Status customer harus active atau suspended." });
      return;
    }
    customer.customerStatus = customerStatus;
    store.save();
    res.json({ customer: store.toPublicUser(customer) });
  });
  app.post("/api/admin/categories", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx || ctx.user.role !== "admin") {
      res.status(403).json({ error: "Akses khusus Admin." });
      return;
    }
    const { name, summary } = req.body ?? {};
    if (!name || !summary) {
      res.status(400).json({ error: "Nama kategori dan deskripsi wajib diisi." });
      return;
    }
    const slug = String(name).trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const category = {
      id: slug || `cat-${crypto2.randomUUID().slice(0, 6)}`,
      name: String(name).trim(),
      slug: slug || `cat-${Date.now()}`,
      summary: String(summary).trim(),
      active: true
    };
    store.getState().categories.push(category);
    store.save();
    res.status(201).json({ category });
  });
  app.patch("/api/admin/categories/:id", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx || ctx.user.role !== "admin") {
      res.status(403).json({ error: "Akses khusus Admin." });
      return;
    }
    const category = store.getState().categories.find((c) => c.id === req.params.id);
    if (!category) {
      res.status(404).json({ error: "Kategori tidak ditemukan." });
      return;
    }
    const { active, name, summary } = req.body ?? {};
    if (typeof active === "boolean") category.active = active;
    if (name) category.name = String(name).trim();
    if (summary) category.summary = String(summary).trim();
    store.save();
    res.json({ category });
  });
  app.patch("/api/admin/providers/:id/verify", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx || ctx.user.role !== "admin") {
      res.status(403).json({ error: "Akses khusus Admin." });
      return;
    }
    const state = store.getState();
    const provider = state.providers.find((p) => p.id === req.params.id);
    if (!provider) {
      res.status(404).json({ error: "Penyedia jasa tidak ditemukan." });
      return;
    }
    const { decision, rejectionReason } = req.body ?? {};
    if (decision !== "approved" && decision !== "rejected") {
      res.status(400).json({ error: "Keputusan harus approved atau rejected." });
      return;
    }
    if (decision === "rejected") {
      const reason = String(rejectionReason ?? "").trim();
      if (reason.length < 5) {
        res.status(400).json({ error: "Harap isi alasan penolakan atau permintaan revisi (min. 5 karakter)." });
        return;
      }
      provider.verificationStatus = "rejected";
      provider.rejectionReason = reason;
      provider.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      store.addNotification(
        provider.userId,
        "Pendaftaran Ditolak / Perlu Revisi",
        `Admin meminta perbaikan data: ${reason}`,
        "error"
      );
    } else {
      provider.verificationStatus = "approved";
      provider.rejectionReason = void 0;
      provider.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      store.addNotification(
        provider.userId,
        "Akun Penyedia Jasa Disetujui",
        "Selamat! Dokumen Anda terverifikasi dan akun Anda telah aktif untuk menerima pesanan.",
        "success"
      );
    }
    store.save();
    res.json({ provider });
  });
  app.get("/api/provider-chats/:providerId", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx || ctx.user.role !== "admin" && ctx.user.role !== "provider") {
      res.status(403).json({
        error: "Pesan pribadi hanya dapat diakses oleh Admin dan Penyedia Jasa terkait."
      });
      return;
    }
    const state = store.getState();
    const provider = state.providers.find((p) => p.id === req.params.providerId);
    if (!provider) {
      res.status(404).json({ error: "Profil penyedia jasa tidak ditemukan." });
      return;
    }
    if (ctx.user.role === "provider" && provider.userId !== ctx.user.id) {
      res.status(403).json({ error: "Anda tidak memiliki akses ke percakapan penyedia lain." });
      return;
    }
    const messages = (state.providerChats ?? []).filter((m) => m.providerId === provider.id).sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    res.json({
      provider: {
        id: provider.id,
        displayName: provider.displayName,
        specialty: provider.specialty,
        verificationStatus: provider.verificationStatus,
        documentName: provider.documentName,
        hourlyRate: provider.hourlyRate,
        serviceArea: provider.serviceArea
      },
      messages
    });
  });
  app.post("/api/provider-chats/:providerId", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx || ctx.user.role !== "admin" && ctx.user.role !== "provider") {
      res.status(403).json({
        error: "Pesan pribadi hanya dapat diakses oleh Admin dan Penyedia Jasa terkait."
      });
      return;
    }
    const state = store.getState();
    const provider = state.providers.find((p) => p.id === req.params.providerId);
    if (!provider) {
      res.status(404).json({ error: "Profil penyedia jasa tidak ditemukan." });
      return;
    }
    if (ctx.user.role === "provider" && provider.userId !== ctx.user.id) {
      res.status(403).json({ error: "Anda tidak memiliki akses ke percakapan penyedia lain." });
      return;
    }
    const rawMessage = req.body?.message;
    const validationErr = validateProviderChatMessage(rawMessage);
    if (validationErr) {
      res.status(400).json({ error: validationErr });
      return;
    }
    if (!Array.isArray(state.providerChats)) {
      state.providerChats = [];
    }
    const senderRole = ctx.user.role === "admin" ? "admin" : "provider";
    const entry = {
      id: `pchat-${crypto2.randomUUID().slice(0, 8)}`,
      providerId: provider.id,
      senderRole,
      senderUserId: ctx.user.id,
      senderName: senderRole === "admin" ? ctx.user.name : provider.displayName,
      message: String(rawMessage).trim(),
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    state.providerChats.push(entry);
    if (senderRole === "admin") {
      store.addNotification(
        provider.userId,
        "Pesan Baru dari Admin HomeExa",
        entry.message.slice(0, 120),
        "info"
      );
    }
    store.save();
    res.status(201).json({ message: entry });
  });
  app.get("/api/maps/reverse-geocode", async (req, res) => {
    const coords = sanitizeLocationCoords({
      lat: req.query.lat,
      lng: req.query.lng
    });
    if (!coords) {
      res.status(400).json({ error: "Koordinat lokasi tidak valid." });
      return;
    }
    const mapsKey = process.env.VITE_GOOGLE_MAPS_API_KEY?.trim() || process.env.GOOGLE_MAPS_API_KEY?.trim();
    if (!mapsKey) {
      res.status(503).json({
        error: "Layanan konversi alamat Google Maps belum dikonfigurasi."
      });
      return;
    }
    try {
      const v4Url = new URL("https://geocode.googleapis.com/v4/geocode/location");
      v4Url.searchParams.set("location.latitude", String(coords.lat));
      v4Url.searchParams.set("location.longitude", String(coords.lng));
      v4Url.searchParams.set("languageCode", "id");
      const v4Res = await fetch(v4Url.toString(), {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": mapsKey,
          "X-Goog-FieldMask": "results.placeId,results.formattedAddress,results.addressComponents,plusCode",
          "X-Goog-Maps-Solution-ID": "gmp_mcp_codeassist_v1_aistudio"
        }
      });
      const v4Body = await v4Res.json().catch(() => null);
      if (v4Res.status === 429 || v4Body?.error?.status === "RESOURCE_EXHAUSTED") {
        res.status(429).json({
          error: "Kuota Google Maps Platform telah tercapai.",
          status: "RESOURCE_EXHAUSTED"
        });
        return;
      }
      if (v4Res.ok && v4Body) {
        const parsed = parseReverseGeocodePayload(v4Body);
        res.json({
          formattedAddress: parsed.formattedAddress,
          placeId: parsed.placeId,
          coords
        });
        return;
      }
      const v3Url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
      v3Url.searchParams.set("latlng", `${coords.lat},${coords.lng}`);
      v3Url.searchParams.set("language", "id");
      v3Url.searchParams.set("key", mapsKey);
      const v3Res = await fetch(v3Url.toString());
      const v3Body = await v3Res.json().catch(() => null);
      if (v3Res.status === 429 || v3Body?.status === "OVER_QUERY_LIMIT" || v3Body?.status === "RESOURCE_EXHAUSTED") {
        res.status(429).json({
          error: "Kuota Google Maps Platform telah tercapai.",
          status: "RESOURCE_EXHAUSTED"
        });
        return;
      }
      if (!v3Res.ok || !v3Body) {
        res.status(502).json({
          error: "Gagal mengambil alamat dari Google Maps. Anda tetap dapat mengetik alamat secara manual.",
          coords
        });
        return;
      }
      const parsedFallback = parseReverseGeocodePayload(v3Body);
      res.json({
        formattedAddress: parsedFallback.formattedAddress,
        placeId: parsedFallback.placeId,
        coords
      });
    } catch {
      res.status(502).json({
        error: "Koneksi ke layanan Google Maps terputus. Silakan lengkapi alamat secara manual.",
        coords
      });
    }
  });
  app.post("/api/recommendation", async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error: "Layanan Konsultan AI belum aktif karena GEMINI_API_KEY belum terpasang di Settings > Secrets."
      });
      return;
    }
    const { message, history } = req.body ?? {};
    if (!message || String(message).trim().length === 0) {
      res.status(400).json({ error: "Pertanyaan tidak boleh kosong." });
      return;
    }
    const state = store.getState();
    const catalogSummary = state.services.filter((s) => s.active).map(
      (s) => `- ${s.name} (Rp ${s.price.toLocaleString("id-ID")}/${s.unit}, durasi ${s.durationHours} jam, rating ${s.rating}): ${s.description}`
    ).join("\n");
    const systemInstruction = `Anda adalah Konsultan Layanan Rumah Tangga Senior untuk ${APP_CONFIG.brandName} (${APP_CONFIG.businessType}).
Slogan: "${APP_CONFIG.tagline}".
Tugas Anda:
1. Jawab dengan ramah, sopan, ringkas, dan persuasif dalam Bahasa Indonesia.
2. Rekomendasikan layanan terbaik dari katalog resmi ${APP_CONFIG.brandName} berikut sesuai kebutuhan rumah tangga pelanggan:
${catalogSummary}
3. Sebutkan estimasi tarif transparan dan sarankan opsi layanan tambahan (Add-on) yang relevan bila cocok, lalu arahkan pelanggan untuk menekan tombol "Pesan Layanan" agar dapat memilih tanggal, jam, serta penyedia jasa terverifikasi.`;
    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build"
          }
        }
      });
      const conversationContext = Array.isArray(history) ? history.slice(-6).map(
        (m) => `${m.role === "user" ? "Pelanggan" : "Konsultan"}: ${String(m.text ?? "")}`
      ).join("\n") : "";
      const promptText = conversationContext ? `${conversationContext}
Pelanggan: ${String(message).trim()}` : String(message).trim();
      let reply = "";
      const candidateModels = ["gemini-4-hydrogen", "gemini-2.5-flash"];
      let lastError = null;
      for (const modelName of candidateModels) {
        try {
          const response = await ai.models.generateContent({
            model: modelName,
            contents: promptText,
            config: {
              systemInstruction
            }
          });
          const text = response.text?.trim();
          if (text) {
            reply = text;
            break;
          }
        } catch (modelErr) {
          lastError = modelErr;
        }
      }
      if (!reply) {
        const rawMsg = lastError instanceof Error ? lastError.message : "";
        const isHighDemand = rawMsg.includes("503") || rawMsg.includes("UNAVAILABLE") || rawMsg.includes("429") || rawMsg.toLowerCase().includes("high demand");
        res.status(503).json({
          error: isHighDemand ? "Layanan Konsultan AI sedang menerima banyak permintaan. Silakan coba kirim ulang pertanyaan Anda beberapa detik lagi." : "Konsultan AI belum dapat memproses pertanyaan saat ini. Silakan coba kembali sebentar lagi."
        });
        return;
      }
      res.json({ reply });
    } catch {
      res.status(502).json({
        error: "Terjadi gangguan koneksi ke layanan Konsultan AI. Silakan coba kembali sebentar lagi."
      });
    }
  });
  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path2.resolve(__dirname, "dist");
    if (fs2.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path2.join(distPath, "index.html"));
      });
    }
  }
  app.use(
    (err, _req, res, next) => {
      const candidate = err;
      if (candidate?.type === "entity.too.large" || candidate?.status === 413 || candidate?.statusCode === 413) {
        res.status(413).json({
          error: "Ukuran file atau data yang dikirim terlalu besar (maksimal 10 MB). Silakan unggah file yang lebih kecil."
        });
        return;
      }
      if (candidate?.type === "entity.parse.failed" || candidate?.status === 400 || candidate?.statusCode === 400) {
        res.status(400).json({ error: "Format permintaan JSON tidak valid." });
        return;
      }
      next(err);
    }
  );
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`${APP_CONFIG.brandName} server running on http://0.0.0.0:${PORT}`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
