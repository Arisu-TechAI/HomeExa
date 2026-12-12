// server.ts
import { GoogleGenAI } from "@google/genai";
import crypto4 from "crypto";
import "dotenv/config";
import express from "express";
import fs3 from "fs";
import path3 from "path";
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

// server/crypto.ts
import bcrypt from "bcryptjs";
import crypto from "crypto";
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

// server/db.ts
import { PGlite } from "@electric-sql/pglite";
import fs from "fs";
import mysql from "mysql2/promise";
import path from "path";
import { Pool } from "pg";
function convertPostgresPlaceholdersToMysql(sql, params = []) {
  const orderedParams = [];
  let result = "";
  let inSingleQuote = false;
  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i];
    if (ch === "'") {
      if (inSingleQuote && sql[i + 1] === "'") {
        result += "''";
        i += 1;
        continue;
      }
      inSingleQuote = !inSingleQuote;
      result += ch;
      continue;
    }
    if (!inSingleQuote && ch === "$") {
      let j = i + 1;
      while (j < sql.length && sql[j] >= "0" && sql[j] <= "9") {
        j += 1;
      }
      if (j > i + 1) {
        const index = Number(sql.slice(i + 1, j)) - 1;
        orderedParams.push(params[index]);
        result += "?";
        i = j - 1;
        continue;
      }
    }
    result += ch;
  }
  return { sql: result, params: orderedParams };
}
var DatabaseManager = class {
  constructor() {
    this.dialect = "postgres";
    this.mode = "PostgreSQL Lokal (PGlite)";
    this.externalConnected = false;
    this.pgPool = null;
    this.mysqlPool = null;
    this.pglite = null;
    this.initPromise = null;
  }
  getInfo() {
    return {
      dialect: this.dialect,
      mode: this.mode,
      externalConnected: this.externalConnected
    };
  }
  async init() {
    if (this.initPromise) return this.initPromise;
    this.initPromise = this.connectAndEnsureSchema();
    return this.initPromise;
  }
  resolveExternalConfig() {
    const rawUrl = process.env.DATABASE_URL?.trim();
    if (rawUrl) {
      if (rawUrl.startsWith("mysql://") || rawUrl.startsWith("mysql2://")) {
        return { type: "mysql", url: rawUrl.replace(/^mysql2:\/\//, "mysql://") };
      }
      if (rawUrl.startsWith("postgres://") || rawUrl.startsWith("postgresql://")) {
        return { type: "postgres", url: rawUrl };
      }
    }
    const dbDialect = process.env.DB_DIALECT?.trim().toLowerCase();
    const dbHost = process.env.DB_HOST?.trim();
    const dbName = process.env.DB_NAME?.trim();
    const dbUser = process.env.DB_USER?.trim();
    const dbPassword = process.env.DB_PASSWORD ?? "";
    const dbPort = process.env.DB_PORT ? Number(process.env.DB_PORT) : void 0;
    if (dbHost && dbName && dbUser) {
      if (dbDialect === "mysql" || dbDialect === "mariadb") {
        return {
          type: "mysql",
          mysqlConfig: {
            host: dbHost,
            port: dbPort || 3306,
            user: dbUser,
            password: dbPassword,
            database: dbName,
            waitForConnections: true,
            connectionLimit: 10,
            ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : void 0
          }
        };
      }
      const encodedUser = encodeURIComponent(dbUser);
      const encodedPass = encodeURIComponent(dbPassword);
      const pgUrl = `postgresql://${encodedUser}:${encodedPass}@${dbHost}:${dbPort || 5432}/${encodeURIComponent(dbName)}`;
      return { type: "postgres", url: pgUrl };
    }
    return { type: "local" };
  }
  async connectAndEnsureSchema() {
    const cfg = this.resolveExternalConfig();
    if (cfg.type === "postgres" && cfg.url) {
      try {
        const useSsl = process.env.DB_SSL === "true" || cfg.url.includes("sslmode=require") || cfg.url.includes("ssl=true");
        const pool = new Pool({
          connectionString: cfg.url,
          ssl: useSsl ? { rejectUnauthorized: false } : void 0,
          connectionTimeoutMillis: 8e3,
          max: 10
        });
        await pool.query("SELECT 1");
        this.pgPool = pool;
        this.dialect = "postgres";
        this.externalConnected = true;
        this.mode = "PostgreSQL Eksternal";
        await this.ensureSchema();
        console.log("[HomeExa DB] Connected to external PostgreSQL database.");
        return;
      } catch (err) {
        console.warn(
          "[HomeExa DB] External PostgreSQL connection failed, falling back to local PGlite:",
          err instanceof Error ? err.message : err
        );
      }
    } else if (cfg.type === "mysql") {
      try {
        const pool = cfg.url ? mysql.createPool({
          uri: cfg.url,
          waitForConnections: true,
          connectionLimit: 10,
          connectTimeout: 8e3
        }) : mysql.createPool(cfg.mysqlConfig);
        await pool.query("SELECT 1");
        this.mysqlPool = pool;
        this.dialect = "mysql";
        this.externalConnected = true;
        this.mode = "MySQL / MariaDB Eksternal";
        await this.ensureSchema();
        console.log("[HomeExa DB] Connected to external MySQL/MariaDB database.");
        return;
      } catch (err) {
        console.warn(
          "[HomeExa DB] External MySQL connection failed, falling back to local PGlite:",
          err instanceof Error ? err.message : err
        );
      }
    }
    const pgDir = path.resolve(process.cwd(), ".data", "pgdata");
    if (!fs.existsSync(pgDir)) {
      fs.mkdirSync(pgDir, { recursive: true });
    }
    this.pglite = new PGlite(pgDir);
    await this.pglite.waitReady;
    this.dialect = "postgres";
    this.externalConnected = false;
    this.mode = "PostgreSQL Lokal (.data/pgdata)";
    await this.ensureSchema();
    console.log("[HomeExa DB] Using local persistent PostgreSQL (.data/pgdata).");
  }
  async ensureSchema() {
    const ddl = this.dialect === "mysql" ? MYSQL_SCHEMA_STATEMENTS : POSTGRES_SCHEMA_STATEMENTS;
    for (const statement of ddl) {
      await this.execute(statement);
    }
  }
  async query(sql, params = []) {
    await this.init();
    if (this.dialect === "mysql" && this.mysqlPool) {
      const converted = convertPostgresPlaceholdersToMysql(sql, params);
      const [rows] = await this.mysqlPool.query(converted.sql, converted.params);
      return rows;
    }
    if (this.pgPool) {
      const res = await this.pgPool.query(sql, params);
      return res.rows;
    }
    if (this.pglite) {
      const res = await this.pglite.query(sql, params);
      return res.rows;
    }
    throw new Error("Database not initialized");
  }
  async execute(sql, params = []) {
    await this.init();
    if (this.dialect === "mysql" && this.mysqlPool) {
      const converted = convertPostgresPlaceholdersToMysql(sql, params);
      await this.mysqlPool.query(converted.sql, converted.params);
      return;
    }
    if (this.pgPool) {
      await this.pgPool.query(sql, params);
      return;
    }
    if (this.pglite) {
      await this.pglite.query(sql, params);
      return;
    }
    throw new Error("Database not initialized");
  }
  async transaction(fn) {
    await this.init();
    if (this.dialect === "mysql" && this.mysqlPool) {
      const conn = await this.mysqlPool.getConnection();
      await conn.beginTransaction();
      const tx = {
        dialect: "mysql",
        query: async (sql, params = []) => {
          const converted = convertPostgresPlaceholdersToMysql(sql, params);
          const [rows] = await conn.query(converted.sql, converted.params);
          return rows;
        },
        execute: async (sql, params = []) => {
          const converted = convertPostgresPlaceholdersToMysql(sql, params);
          await conn.query(converted.sql, converted.params);
        }
      };
      try {
        const result = await fn(tx);
        await conn.commit();
        return result;
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    }
    if (this.pgPool) {
      const client = await this.pgPool.connect();
      await client.query("BEGIN");
      const tx = {
        dialect: "postgres",
        query: async (sql, params = []) => {
          const res = await client.query(sql, params);
          return res.rows;
        },
        execute: async (sql, params = []) => {
          await client.query(sql, params);
        }
      };
      try {
        const result = await fn(tx);
        await client.query("COMMIT");
        return result;
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
    }
    if (this.pglite) {
      return this.pglite.transaction(async (pgTx) => {
        const tx = {
          dialect: "postgres",
          query: async (sql, params = []) => {
            const res = await pgTx.query(sql, params);
            return res.rows;
          },
          execute: async (sql, params = []) => {
            await pgTx.query(sql, params);
          }
        };
        return fn(tx);
      });
    }
    throw new Error("Database not initialized");
  }
};
var POSTGRES_SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(64) PRIMARY KEY,
    username VARCHAR(100),
    name VARCHAR(200) NOT NULL,
    email VARCHAR(200) NOT NULL UNIQUE,
    phone VARCHAR(64) NOT NULL,
    address TEXT NOT NULL,
    avatar_url TEXT,
    email_updated_at VARCHAR(64),
    role VARCHAR(32) NOT NULL,
    customer_status VARCHAR(32),
    password_hash TEXT,
    password_salt TEXT,
    created_at VARCHAR(64) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS admin_credentials (
    id VARCHAR(32) PRIMARY KEY,
    username VARCHAR(100),
    email VARCHAR(200) NOT NULL,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    claimed_at VARCHAR(64) NOT NULL,
    password_updated_via_reset BOOLEAN NOT NULL DEFAULT FALSE
  )`,
  `CREATE TABLE IF NOT EXISTS admin_profiles (
    id VARCHAR(32) PRIMARY KEY,
    username VARCHAR(100),
    name VARCHAR(200) NOT NULL,
    email VARCHAR(200) NOT NULL,
    phone VARCHAR(64) NOT NULL,
    address TEXT NOT NULL,
    avatar_url TEXT,
    email_updated_at VARCHAR(64),
    created_at VARCHAR(64) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token VARCHAR(128) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    role VARCHAR(32) NOT NULL,
    expires_at BIGINT NOT NULL,
    created_at VARCHAR(64) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS password_reset_challenges (
    email VARCHAR(200) PRIMARY KEY,
    target_type VARCHAR(16) NOT NULL,
    user_id VARCHAR(64) NOT NULL,
    role VARCHAR(32) NOT NULL,
    code_hash TEXT NOT NULL,
    code_salt TEXT NOT NULL,
    expires_at BIGINT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    created_at VARCHAR(64) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS categories (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    slug VARCHAR(200) NOT NULL,
    summary TEXT NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE
  )`,
  `CREATE TABLE IF NOT EXISTS providers (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    display_name VARCHAR(200) NOT NULL,
    category_id VARCHAR(64) NOT NULL,
    specialty VARCHAR(255) NOT NULL,
    experience_years INTEGER NOT NULL,
    hourly_rate INTEGER NOT NULL,
    service_area VARCHAR(255) NOT NULL,
    bio TEXT NOT NULL,
    avatar_url TEXT NOT NULL,
    rating DOUBLE PRECISION NOT NULL,
    review_count INTEGER NOT NULL,
    available BOOLEAN NOT NULL DEFAULT TRUE,
    verification_status VARCHAR(40) NOT NULL,
    rejection_reason TEXT,
    document_name VARCHAR(255) NOT NULL,
    document_type VARCHAR(120) NOT NULL,
    document_preview TEXT,
    updated_at VARCHAR(64) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS services (
    id VARCHAR(64) PRIMARY KEY,
    category_id VARCHAR(64) NOT NULL,
    provider_id VARCHAR(64),
    location VARCHAR(255),
    name VARCHAR(255) NOT NULL,
    price INTEGER NOT NULL,
    unit VARCHAR(64) NOT NULL,
    duration_hours INTEGER NOT NULL,
    rating DOUBLE PRECISION NOT NULL,
    review_count INTEGER NOT NULL,
    description TEXT NOT NULL,
    image TEXT NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    add_ons_json TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS orders (
    id VARCHAR(64) PRIMARY KEY,
    customer_id VARCHAR(64) NOT NULL,
    customer_name VARCHAR(200) NOT NULL,
    customer_phone VARCHAR(64) NOT NULL,
    provider_id VARCHAR(64) NOT NULL,
    provider_name VARCHAR(200) NOT NULL,
    service_id VARCHAR(64) NOT NULL,
    service_name VARCHAR(255) NOT NULL,
    category_id VARCHAR(64) NOT NULL,
    booking_date VARCHAR(32) NOT NULL,
    time_period VARCHAR(32) NOT NULL,
    time_slot VARCHAR(32) NOT NULL,
    hours INTEGER NOT NULL,
    address TEXT NOT NULL,
    location_coords_json TEXT,
    notes TEXT NOT NULL,
    selected_add_ons_json TEXT NOT NULL,
    base_subtotal INTEGER NOT NULL,
    add_ons_subtotal INTEGER NOT NULL,
    platform_fee INTEGER NOT NULL,
    total_amount INTEGER NOT NULL,
    payment_method VARCHAR(120) NOT NULL,
    status VARCHAR(48) NOT NULL,
    rejection_reason TEXT,
    completion_proof_url TEXT,
    completion_note TEXT,
    completed_at VARCHAR(64),
    rating_given INTEGER,
    review_comment TEXT,
    review_photo_url TEXT,
    created_at VARCHAR(64) NOT NULL,
    updated_at VARCHAR(64) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS notifications (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(24) NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at VARCHAR(64) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS provider_chats (
    id VARCHAR(64) PRIMARY KEY,
    provider_id VARCHAR(64) NOT NULL,
    sender_role VARCHAR(24) NOT NULL,
    sender_user_id VARCHAR(64) NOT NULL,
    sender_name VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    created_at VARCHAR(64) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS gallery_items (
    id VARCHAR(96) PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(120) NOT NULL,
    category_id VARCHAR(64),
    caption TEXT NOT NULL,
    image TEXT NOT NULL,
    provider_name VARCHAR(200),
    service_name VARCHAR(255),
    created_at VARCHAR(64),
    is_work_documentation BOOLEAN NOT NULL DEFAULT FALSE
  )`,
  `CREATE TABLE IF NOT EXISTS media_files (
    id VARCHAR(64) PRIMARY KEY,
    owner_user_id VARCHAR(64) NOT NULL,
    purpose VARCHAR(48) NOT NULL,
    access_scope VARCHAR(24) NOT NULL,
    original_name VARCHAR(255) NOT NULL,
    mime_type VARCHAR(120) NOT NULL,
    original_bytes INTEGER NOT NULL,
    stored_bytes INTEGER NOT NULL,
    compression VARCHAR(16) NOT NULL,
    content_base64 TEXT NOT NULL,
    created_at VARCHAR(64) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS activity_logs (
    id VARCHAR(64) PRIMARY KEY,
    actor_user_id VARCHAR(64) NOT NULL,
    actor_role VARCHAR(32) NOT NULL,
    actor_name VARCHAR(200) NOT NULL,
    action VARCHAR(64) NOT NULL,
    entity_type VARCHAR(48) NOT NULL,
    entity_id VARCHAR(96) NOT NULL,
    summary TEXT NOT NULL,
    metadata_json TEXT,
    created_at VARCHAR(64) NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_provider ON orders(provider_id)`,
  `CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_logs(created_at DESC)`
];
var MYSQL_SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(64) PRIMARY KEY,
    username VARCHAR(100),
    name VARCHAR(200) NOT NULL,
    email VARCHAR(200) NOT NULL UNIQUE,
    phone VARCHAR(64) NOT NULL,
    address TEXT NOT NULL,
    avatar_url MEDIUMTEXT,
    email_updated_at VARCHAR(64),
    role VARCHAR(32) NOT NULL,
    customer_status VARCHAR(32),
    password_hash TEXT,
    password_salt TEXT,
    created_at VARCHAR(64) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS admin_credentials (
    id VARCHAR(32) PRIMARY KEY,
    username VARCHAR(100),
    email VARCHAR(200) NOT NULL,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    claimed_at VARCHAR(64) NOT NULL,
    password_updated_via_reset TINYINT(1) NOT NULL DEFAULT 0
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS admin_profiles (
    id VARCHAR(32) PRIMARY KEY,
    username VARCHAR(100),
    name VARCHAR(200) NOT NULL,
    email VARCHAR(200) NOT NULL,
    phone VARCHAR(64) NOT NULL,
    address TEXT NOT NULL,
    avatar_url MEDIUMTEXT,
    email_updated_at VARCHAR(64),
    created_at VARCHAR(64) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token VARCHAR(128) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    role VARCHAR(32) NOT NULL,
    expires_at BIGINT NOT NULL,
    created_at VARCHAR(64) NOT NULL,
    INDEX idx_sessions_user (user_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS password_reset_challenges (
    email VARCHAR(200) PRIMARY KEY,
    target_type VARCHAR(16) NOT NULL,
    user_id VARCHAR(64) NOT NULL,
    role VARCHAR(32) NOT NULL,
    code_hash TEXT NOT NULL,
    code_salt TEXT NOT NULL,
    expires_at BIGINT NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    created_at VARCHAR(64) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS categories (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    slug VARCHAR(200) NOT NULL,
    summary TEXT NOT NULL,
    active TINYINT(1) NOT NULL DEFAULT 1
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS providers (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    display_name VARCHAR(200) NOT NULL,
    category_id VARCHAR(64) NOT NULL,
    specialty VARCHAR(255) NOT NULL,
    experience_years INT NOT NULL,
    hourly_rate INT NOT NULL,
    service_area VARCHAR(255) NOT NULL,
    bio TEXT NOT NULL,
    avatar_url MEDIUMTEXT NOT NULL,
    rating DOUBLE NOT NULL,
    review_count INT NOT NULL,
    available TINYINT(1) NOT NULL DEFAULT 1,
    verification_status VARCHAR(40) NOT NULL,
    rejection_reason TEXT,
    document_name VARCHAR(255) NOT NULL,
    document_type VARCHAR(120) NOT NULL,
    document_preview MEDIUMTEXT,
    updated_at VARCHAR(64) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS services (
    id VARCHAR(64) PRIMARY KEY,
    category_id VARCHAR(64) NOT NULL,
    provider_id VARCHAR(64),
    location VARCHAR(255),
    name VARCHAR(255) NOT NULL,
    price INT NOT NULL,
    unit VARCHAR(64) NOT NULL,
    duration_hours INT NOT NULL,
    rating DOUBLE NOT NULL,
    review_count INT NOT NULL,
    description TEXT NOT NULL,
    image MEDIUMTEXT NOT NULL,
    active TINYINT(1) NOT NULL DEFAULT 1,
    add_ons_json MEDIUMTEXT NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS orders (
    id VARCHAR(64) PRIMARY KEY,
    customer_id VARCHAR(64) NOT NULL,
    customer_name VARCHAR(200) NOT NULL,
    customer_phone VARCHAR(64) NOT NULL,
    provider_id VARCHAR(64) NOT NULL,
    provider_name VARCHAR(200) NOT NULL,
    service_id VARCHAR(64) NOT NULL,
    service_name VARCHAR(255) NOT NULL,
    category_id VARCHAR(64) NOT NULL,
    booking_date VARCHAR(32) NOT NULL,
    time_period VARCHAR(32) NOT NULL,
    time_slot VARCHAR(32) NOT NULL,
    hours INT NOT NULL,
    address TEXT NOT NULL,
    location_coords_json TEXT,
    notes TEXT NOT NULL,
    selected_add_ons_json MEDIUMTEXT NOT NULL,
    base_subtotal INT NOT NULL,
    add_ons_subtotal INT NOT NULL,
    platform_fee INT NOT NULL,
    total_amount INT NOT NULL,
    payment_method VARCHAR(120) NOT NULL,
    status VARCHAR(48) NOT NULL,
    rejection_reason TEXT,
    completion_proof_url MEDIUMTEXT,
    completion_note TEXT,
    completed_at VARCHAR(64),
    rating_given INT,
    review_comment TEXT,
    review_photo_url MEDIUMTEXT,
    created_at VARCHAR(64) NOT NULL,
    updated_at VARCHAR(64) NOT NULL,
    INDEX idx_orders_customer (customer_id),
    INDEX idx_orders_provider (provider_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS notifications (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(24) NOT NULL,
    is_read TINYINT(1) NOT NULL DEFAULT 0,
    created_at VARCHAR(64) NOT NULL,
    INDEX idx_notifications_user (user_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS provider_chats (
    id VARCHAR(64) PRIMARY KEY,
    provider_id VARCHAR(64) NOT NULL,
    sender_role VARCHAR(24) NOT NULL,
    sender_user_id VARCHAR(64) NOT NULL,
    sender_name VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    created_at VARCHAR(64) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS gallery_items (
    id VARCHAR(96) PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(120) NOT NULL,
    category_id VARCHAR(64),
    caption TEXT NOT NULL,
    image MEDIUMTEXT NOT NULL,
    provider_name VARCHAR(200),
    service_name VARCHAR(255),
    created_at VARCHAR(64),
    is_work_documentation TINYINT(1) NOT NULL DEFAULT 0
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS media_files (
    id VARCHAR(64) PRIMARY KEY,
    owner_user_id VARCHAR(64) NOT NULL,
    purpose VARCHAR(48) NOT NULL,
    access_scope VARCHAR(24) NOT NULL,
    original_name VARCHAR(255) NOT NULL,
    mime_type VARCHAR(120) NOT NULL,
    original_bytes INT NOT NULL,
    stored_bytes INT NOT NULL,
    compression VARCHAR(16) NOT NULL,
    content_base64 LONGTEXT NOT NULL,
    created_at VARCHAR(64) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS activity_logs (
    id VARCHAR(64) PRIMARY KEY,
    actor_user_id VARCHAR(64) NOT NULL,
    actor_role VARCHAR(32) NOT NULL,
    actor_name VARCHAR(200) NOT NULL,
    action VARCHAR(64) NOT NULL,
    entity_type VARCHAR(48) NOT NULL,
    entity_id VARCHAR(96) NOT NULL,
    summary TEXT NOT NULL,
    metadata_json MEDIUMTEXT,
    created_at VARCHAR(64) NOT NULL,
    INDEX idx_activity_created (created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`
];
var db = new DatabaseManager();

// server/mediaStore.ts
import crypto2 from "crypto";
import zlib from "zlib";
var ALLOWED_MIMES = /* @__PURE__ */ new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
  "application/pdf"
]);
var MAX_RAW_FILE_BYTES = 3 * 1024 * 1024;
function parseBase64DataUrl(dataUrl) {
  const trimmed = dataUrl.trim();
  const match = /^data:([a-z0-9.+/-]+);base64,([A-Za-z0-9+/=]+)$/i.exec(trimmed);
  if (!match) return null;
  const mimeType = match[1].toLowerCase() === "image/jpg" ? "image/jpeg" : match[1].toLowerCase();
  if (!ALLOWED_MIMES.has(mimeType)) return null;
  const buffer = Buffer.from(match[2], "base64");
  if (buffer.length === 0 || buffer.length > MAX_RAW_FILE_BYTES) return null;
  return { mimeType, buffer };
}
async function saveDataUrlToMediaFile(input, executor) {
  const parsed = parseBase64DataUrl(input.dataUrl);
  if (!parsed) return null;
  const originalBytes = parsed.buffer.length;
  const gzipped = zlib.gzipSync(parsed.buffer, { level: 9 });
  const useGzip = gzipped.length < originalBytes;
  const finalBuffer = useGzip ? gzipped : parsed.buffer;
  const compression = useGzip ? "gzip" : "none";
  const storedBytes = finalBuffer.length;
  const id = `file-${crypto2.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const cleanName = input.originalName.trim().slice(0, 200) || `${input.purpose}-${id}`;
  const runner = executor ?? db;
  await runner.execute(
    `INSERT INTO media_files (
      id, owner_user_id, purpose, access_scope, original_name, mime_type,
      original_bytes, stored_bytes, compression, content_base64, created_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [
      id,
      input.ownerUserId,
      input.purpose,
      input.accessScope,
      cleanName,
      parsed.mimeType,
      originalBytes,
      storedBytes,
      compression,
      finalBuffer.toString("base64"),
      now
    ]
  );
  return {
    id,
    url: `/api/files/${id}`,
    originalBytes,
    storedBytes,
    mimeType: parsed.mimeType
  };
}
async function getMediaFileById(id) {
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) return null;
  const rows = await db.query(
    `SELECT id, owner_user_id, purpose, access_scope, original_name, mime_type,
            original_bytes, stored_bytes, compression, content_base64, created_at
     FROM media_files WHERE id = $1`,
    [id]
  );
  const row = rows[0];
  if (!row) return null;
  const rawCompressed = Buffer.from(row.content_base64, "base64");
  const buffer = row.compression === "gzip" ? zlib.gunzipSync(rawCompressed) : rawCompressed;
  return {
    id: row.id,
    ownerUserId: row.owner_user_id,
    purpose: row.purpose,
    accessScope: row.access_scope,
    originalName: row.original_name,
    mimeType: row.mime_type,
    originalBytes: Number(row.original_bytes),
    storedBytes: Number(row.stored_bytes),
    buffer,
    createdAt: row.created_at
  };
}

// server/repository.ts
import crypto3 from "crypto";
import fs2 from "fs";
import path2 from "path";
function createInitialSeed() {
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
  const categories = APP_CONFIG.categories.map((cat) => ({ ...cat }));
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
function parseJsonSafe(raw, fallback) {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}
function mapUserRow(r) {
  return {
    id: String(r.id),
    username: r.username ? String(r.username) : void 0,
    name: String(r.name),
    email: String(r.email),
    phone: String(r.phone),
    address: String(r.address),
    avatarUrl: r.avatar_url ? String(r.avatar_url) : void 0,
    emailUpdatedAt: r.email_updated_at ? String(r.email_updated_at) : void 0,
    role: r.role,
    customerStatus: r.customer_status ? String(r.customer_status) : void 0,
    passwordHash: r.password_hash ? String(r.password_hash) : void 0,
    passwordSalt: r.password_salt ? String(r.password_salt) : void 0,
    createdAt: String(r.created_at)
  };
}
function mapProviderRow(r) {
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
      r.verification_status
    ),
    rejectionReason: r.rejection_reason ? String(r.rejection_reason) : void 0,
    documentName: String(r.document_name),
    documentType: String(r.document_type),
    documentPreview: r.document_preview ? String(r.document_preview) : void 0,
    updatedAt: String(r.updated_at)
  };
}
function mapCategoryRow(r) {
  return {
    id: String(r.id),
    name: String(r.name),
    slug: String(r.slug),
    summary: String(r.summary),
    active: Boolean(r.active)
  };
}
function mapServiceRow(r) {
  return {
    id: String(r.id),
    categoryId: String(r.category_id),
    providerId: r.provider_id ? String(r.provider_id) : void 0,
    location: r.location ? String(r.location) : void 0,
    name: String(r.name),
    price: Number(r.price),
    unit: String(r.unit),
    durationHours: Number(r.duration_hours),
    rating: Number(r.rating),
    reviewCount: Number(r.review_count),
    description: String(r.description),
    image: String(r.image),
    active: Boolean(r.active),
    addOns: parseJsonSafe(String(r.add_ons_json ?? "[]"), [])
  };
}
function mapOrderRow(r) {
  const coords = parseJsonSafe(
    r.location_coords_json ? String(r.location_coords_json) : void 0,
    void 0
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
    timePeriod: String(r.time_period),
    timeSlot: String(r.time_slot),
    hours: Number(r.hours),
    address: String(r.address),
    ...coords ? { locationCoords: coords } : {},
    notes: String(r.notes ?? ""),
    selectedAddOns: parseJsonSafe(String(r.selected_add_ons_json ?? "[]"), []),
    baseSubtotal: Number(r.base_subtotal),
    addOnsSubtotal: Number(r.add_ons_subtotal),
    platformFee: Number(r.platform_fee),
    totalAmount: Number(r.total_amount),
    paymentMethod: String(r.payment_method),
    status: String(r.status),
    rejectionReason: r.rejection_reason ? String(r.rejection_reason) : void 0,
    completionProofUrl: r.completion_proof_url ? String(r.completion_proof_url) : void 0,
    completionNote: r.completion_note ? String(r.completion_note) : void 0,
    completedAt: r.completed_at ? String(r.completed_at) : void 0,
    ratingGiven: r.rating_given !== null && r.rating_given !== void 0 ? Number(r.rating_given) : void 0,
    reviewComment: r.review_comment ? String(r.review_comment) : void 0,
    reviewPhotoUrl: r.review_photo_url ? String(r.review_photo_url) : void 0,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at)
  };
}
function mapNotificationRow(r) {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    title: String(r.title),
    message: String(r.message),
    type: String(r.type),
    read: Boolean(r.is_read),
    createdAt: String(r.created_at)
  };
}
function mapChatRow(r) {
  return {
    id: String(r.id),
    providerId: String(r.provider_id),
    senderRole: String(r.sender_role),
    senderUserId: String(r.sender_user_id),
    senderName: String(r.sender_name),
    message: String(r.message),
    createdAt: String(r.created_at)
  };
}
function mapGalleryRow(r) {
  return {
    id: String(r.id),
    title: String(r.title),
    category: String(r.category),
    categoryId: r.category_id ? String(r.category_id) : void 0,
    caption: String(r.caption),
    image: String(r.image),
    providerName: r.provider_name ? String(r.provider_name) : void 0,
    serviceName: r.service_name ? String(r.service_name) : void 0,
    createdAt: r.created_at ? String(r.created_at) : void 0,
    isWorkDocumentation: Boolean(r.is_work_documentation)
  };
}
function mapActivityLogRow(r) {
  return {
    id: String(r.id),
    actorUserId: String(r.actor_user_id),
    actorRole: String(r.actor_role),
    actorName: String(r.actor_name),
    action: String(r.action),
    entityType: String(r.entity_type),
    entityId: String(r.entity_id),
    summary: String(r.summary),
    metadata: parseJsonSafe(
      r.metadata_json ? String(r.metadata_json) : void 0,
      void 0
    ),
    createdAt: String(r.created_at)
  };
}
var MarketplaceRepository = class {
  constructor() {
    this.readyPromise = null;
  }
  async init() {
    if (this.readyPromise) return this.readyPromise;
    this.readyPromise = this.initializeAndMigrate();
    return this.readyPromise;
  }
  async initializeAndMigrate() {
    await db.init();
    const existingCats = await db.query(
      "SELECT COUNT(*) AS cnt FROM categories"
    );
    const existingUsers = await db.query(
      "SELECT COUNT(*) AS cnt FROM users"
    );
    const catCount = Number(existingCats[0]?.cnt ?? 0);
    const userCount = Number(existingUsers[0]?.cnt ?? 0);
    if (catCount > 0 || userCount > 0) {
      return;
    }
    const legacyStorePath = path2.resolve(process.cwd(), ".data", "homeexa-store.json");
    const legacySessionsPath = path2.resolve(process.cwd(), ".data", "homeexa-sessions.json");
    let sourceState = null;
    let migratedFromLegacy = false;
    if (fs2.existsSync(legacyStorePath)) {
      try {
        const parsed = JSON.parse(fs2.readFileSync(legacyStorePath, "utf-8"));
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.categories)) {
          sourceState = parsed;
          migratedFromLegacy = true;
        }
      } catch {
      }
    }
    if (!sourceState) {
      sourceState = createInitialSeed();
    }
    await db.transaction(async (tx) => {
      for (const user of sourceState.users) {
        let avatarUrl = user.avatarUrl ?? null;
        if (avatarUrl && avatarUrl.startsWith("data:")) {
          const saved = await saveDataUrlToMediaFile(
            {
              dataUrl: avatarUrl,
              ownerUserId: user.id,
              purpose: "avatar",
              accessScope: "public",
              originalName: `avatar-${user.id}`
            },
            tx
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
            user.createdAt
          ]
        );
      }
      if (sourceState.adminCredential) {
        const ac = sourceState.adminCredential;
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
            Boolean(ac.passwordUpdatedViaReset)
          ]
        );
      }
      if (sourceState.adminProfile) {
        const ap = sourceState.adminProfile;
        let avatarUrl = ap.avatarUrl ?? null;
        if (avatarUrl && avatarUrl.startsWith("data:")) {
          const saved = await saveDataUrlToMediaFile(
            {
              dataUrl: avatarUrl,
              ownerUserId: "admin-root",
              purpose: "avatar",
              accessScope: "public",
              originalName: "avatar-admin"
            },
            tx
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
            ap.createdAt ?? (/* @__PURE__ */ new Date()).toISOString()
          ]
        );
      }
      for (const cat of sourceState.categories) {
        await tx.execute(
          `INSERT INTO categories (id, name, slug, summary, active) VALUES ($1, $2, $3, $4, $5)`,
          [cat.id, cat.name, cat.slug, cat.summary, Boolean(cat.active)]
        );
      }
      for (const prov of sourceState.providers) {
        let avatarUrl = prov.avatarUrl;
        if (avatarUrl && avatarUrl.startsWith("data:")) {
          const saved = await saveDataUrlToMediaFile(
            {
              dataUrl: avatarUrl,
              ownerUserId: prov.userId,
              purpose: "avatar",
              accessScope: "public",
              originalName: `provider-avatar-${prov.id}`
            },
            tx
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
              originalName: prov.documentName
            },
            tx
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
            prov.updatedAt
          ]
        );
      }
      for (const srv of sourceState.services) {
        let srvImage = srv.image;
        if (srvImage && srvImage.startsWith("data:")) {
          const saved = await saveDataUrlToMediaFile(
            {
              dataUrl: srvImage,
              ownerUserId: "system",
              purpose: "service_image",
              accessScope: "public",
              originalName: `service-${srv.id}`
            },
            tx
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
            JSON.stringify(srv.addOns ?? [])
          ]
        );
      }
      for (const order of sourceState.orders) {
        let proofUrl = order.completionProofUrl ?? null;
        if (proofUrl && proofUrl.startsWith("data:")) {
          const saved = await saveDataUrlToMediaFile(
            {
              dataUrl: proofUrl,
              ownerUserId: order.providerId,
              purpose: "completion_proof",
              accessScope: "public",
              originalName: `proof-${order.id}`
            },
            tx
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
              originalName: `review-${order.id}`
            },
            tx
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
            order.updatedAt
          ]
        );
      }
      for (const notif of sourceState.notifications ?? []) {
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
            notif.createdAt
          ]
        );
      }
      for (const chat of sourceState.providerChats ?? []) {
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
            chat.createdAt
          ]
        );
      }
      for (const gal of sourceState.galleryItems ?? []) {
        let galImg = gal.image;
        if (galImg && galImg.startsWith("data:")) {
          const saved = await saveDataUrlToMediaFile(
            {
              dataUrl: galImg,
              ownerUserId: "system",
              purpose: "gallery",
              accessScope: "public",
              originalName: `gallery-${gal.id}`
            },
            tx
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
            gal.createdAt ?? (/* @__PURE__ */ new Date()).toISOString(),
            Boolean(gal.isWorkDocumentation)
          ]
        );
      }
      if (fs2.existsSync(legacySessionsPath)) {
        try {
          const sessions = JSON.parse(
            fs2.readFileSync(legacySessionsPath, "utf-8")
          );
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
                    (/* @__PURE__ */ new Date()).toISOString()
                  ]
                );
              }
            }
          }
        } catch {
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
          summary: migratedFromLegacy ? `Migrasi data awal dari penyimpanan lokal ke database (${db.getInfo().mode}) selesai.` : `Inisialisasi data awal HomeExa ke database (${db.getInfo().mode}) selesai.`,
          metadata: {
            users: sourceState.users.length,
            providers: sourceState.providers.length,
            services: sourceState.services.length,
            orders: sourceState.orders.length
          }
        },
        tx
      );
    });
  }
  toPublicUser(user) {
    const { passwordHash: _ph, passwordSalt: _ps, ...publicFields } = user;
    return publicFields;
  }
  async getAdminCredential() {
    await this.init();
    const rows = await db.query(
      `SELECT username, email, password_hash, password_salt, claimed_at, password_updated_via_reset
       FROM admin_credentials WHERE id = $1`,
      ["admin-root"]
    );
    const r = rows[0];
    if (!r) return null;
    return {
      username: r.username ? String(r.username) : void 0,
      email: String(r.email),
      passwordHash: String(r.password_hash),
      passwordSalt: String(r.password_salt),
      claimedAt: String(r.claimed_at),
      passwordUpdatedViaReset: Boolean(r.password_updated_via_reset)
    };
  }
  async upsertAdminCredential(cred) {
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
          "admin-root"
        ]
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
          Boolean(cred.passwordUpdatedViaReset)
        ]
      );
    }
  }
  async getAdminProfile() {
    await this.init();
    const rows = await db.query(
      `SELECT username, name, email, phone, address, avatar_url, email_updated_at, created_at
       FROM admin_profiles WHERE id = $1`,
      ["admin-root"]
    );
    const r = rows[0];
    if (!r) return null;
    return {
      username: r.username ? String(r.username) : void 0,
      name: String(r.name),
      email: String(r.email),
      phone: String(r.phone),
      address: String(r.address),
      avatarUrl: r.avatar_url ? String(r.avatar_url) : void 0,
      emailUpdatedAt: r.email_updated_at ? String(r.email_updated_at) : void 0,
      createdAt: String(r.created_at)
    };
  }
  async upsertAdminProfile(profile) {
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
          "admin-root"
        ]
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
          profile.createdAt ?? (/* @__PURE__ */ new Date()).toISOString()
        ]
      );
    }
  }
  async getAdminPublicUser() {
    const [profile, cred] = await Promise.all([
      this.getAdminProfile(),
      this.getAdminCredential()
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
      createdAt: profile?.createdAt ?? cred?.claimedAt ?? (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  // Users
  async listUsers() {
    await this.init();
    const rows = await db.query(
      `SELECT * FROM users ORDER BY created_at DESC`
    );
    return rows.map(mapUserRow);
  }
  async findUserById(id) {
    await this.init();
    const rows = await db.query(
      `SELECT * FROM users WHERE id = $1`,
      [id]
    );
    return rows[0] ? mapUserRow(rows[0]) : null;
  }
  async findUserByIdentifier(identifier) {
    await this.init();
    const norm = identifier.trim().toLowerCase();
    const rows = await db.query(
      `SELECT * FROM users WHERE LOWER(email) = $1 OR LOWER(username) = $2`,
      [norm, norm]
    );
    return rows[0] ? mapUserRow(rows[0]) : null;
  }
  async isUsernameTaken(username, excludeUserId) {
    await this.init();
    const norm = username.trim().toLowerCase();
    if (!norm) return false;
    const rows = excludeUserId ? await db.query(
      `SELECT id FROM users WHERE LOWER(username) = $1 AND id <> $2`,
      [norm, excludeUserId]
    ) : await db.query(
      `SELECT id FROM users WHERE LOWER(username) = $1`,
      [norm]
    );
    return rows.length > 0;
  }
  async isEmailTaken(email, excludeUserId) {
    await this.init();
    const norm = email.trim().toLowerCase();
    const rows = excludeUserId ? await db.query(
      `SELECT id FROM users WHERE LOWER(email) = $1 AND id <> $2`,
      [norm, excludeUserId]
    ) : await db.query(
      `SELECT id FROM users WHERE LOWER(email) = $1`,
      [norm]
    );
    return rows.length > 0;
  }
  async createUser(user) {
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
        user.createdAt
      ]
    );
  }
  async updateUser(user) {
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
        user.id
      ]
    );
  }
  // Sessions
  async createSession(userId, role) {
    await this.init();
    const token = crypto3.randomBytes(32).toString("hex");
    const expiresAt = Date.now() + 1e3 * 60 * 60 * 24 * 30;
    await db.execute(
      `INSERT INTO sessions (token, user_id, role, expires_at, created_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [token, userId, role, expiresAt, (/* @__PURE__ */ new Date()).toISOString()]
    );
    return token;
  }
  async getSession(token) {
    if (!token) return null;
    await this.init();
    const rows = await db.query(
      `SELECT token, user_id, role, expires_at FROM sessions WHERE token = $1`,
      [token]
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
      role: String(r.role),
      expiresAt
    };
  }
  async revokeSession(token) {
    if (!token) return;
    await this.init();
    await db.execute(`DELETE FROM sessions WHERE token = $1`, [token]);
  }
  async revokeUserSessions(userId) {
    await this.init();
    await db.execute(`DELETE FROM sessions WHERE user_id = $1`, [userId]);
  }
  // Password reset challenges
  async savePasswordResetChallenge(challenge) {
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
        challenge.createdAt
      ]
    );
  }
  async getPasswordResetChallenge(email) {
    await this.init();
    const rows = await db.query(
      `SELECT * FROM password_reset_challenges WHERE email = $1`,
      [email.toLowerCase()]
    );
    const r = rows[0];
    if (!r) return null;
    return {
      email: String(r.email),
      targetType: String(r.target_type),
      userId: String(r.user_id),
      role: String(r.role),
      codeHash: String(r.code_hash),
      codeSalt: String(r.code_salt),
      expiresAt: Number(r.expires_at),
      attempts: Number(r.attempts),
      createdAt: String(r.created_at)
    };
  }
  async incrementPasswordResetAttempts(email) {
    await this.init();
    const challenge = await this.getPasswordResetChallenge(email);
    const nextAttempts = (challenge?.attempts ?? 0) + 1;
    await db.execute(
      `UPDATE password_reset_challenges SET attempts = $1 WHERE email = $2`,
      [nextAttempts, email.toLowerCase()]
    );
    return nextAttempts;
  }
  async deletePasswordResetChallenge(email) {
    await this.init();
    await db.execute(`DELETE FROM password_reset_challenges WHERE email = $1`, [
      email.toLowerCase()
    ]);
  }
  // Categories
  async listCategories(onlyActive = false) {
    await this.init();
    const rows = onlyActive ? await db.query(
      `SELECT * FROM categories WHERE active = $1`,
      [true]
    ) : await db.query(`SELECT * FROM categories`);
    return rows.map(mapCategoryRow);
  }
  async findCategoryById(id) {
    await this.init();
    const rows = await db.query(
      `SELECT * FROM categories WHERE id = $1`,
      [id]
    );
    return rows[0] ? mapCategoryRow(rows[0]) : null;
  }
  async createCategory(cat) {
    await this.init();
    await db.execute(
      `INSERT INTO categories (id, name, slug, summary, active) VALUES ($1, $2, $3, $4, $5)`,
      [cat.id, cat.name, cat.slug, cat.summary, Boolean(cat.active)]
    );
  }
  async updateCategory(cat) {
    await this.init();
    await db.execute(
      `UPDATE categories SET name = $1, slug = $2, summary = $3, active = $4 WHERE id = $5`,
      [cat.name, cat.slug, cat.summary, Boolean(cat.active), cat.id]
    );
  }
  // Providers
  async listProviders() {
    await this.init();
    const rows = await db.query(
      `SELECT * FROM providers ORDER BY updated_at DESC`
    );
    return rows.map(mapProviderRow);
  }
  async findProviderById(id) {
    await this.init();
    const rows = await db.query(
      `SELECT * FROM providers WHERE id = $1`,
      [id]
    );
    return rows[0] ? mapProviderRow(rows[0]) : null;
  }
  async findProviderByUserId(userId) {
    await this.init();
    const rows = await db.query(
      `SELECT * FROM providers WHERE user_id = $1`,
      [userId]
    );
    return rows[0] ? mapProviderRow(rows[0]) : null;
  }
  async createProvider(prov) {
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
        prov.updatedAt
      ]
    );
  }
  async updateProvider(prov) {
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
        prov.id
      ]
    );
  }
  // Services
  async listServices() {
    await this.init();
    const rows = await db.query(`SELECT * FROM services`);
    return rows.map(mapServiceRow);
  }
  async findServiceById(id) {
    await this.init();
    const rows = await db.query(
      `SELECT * FROM services WHERE id = $1`,
      [id]
    );
    return rows[0] ? mapServiceRow(rows[0]) : null;
  }
  async createService(srv) {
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
        JSON.stringify(srv.addOns ?? [])
      ]
    );
  }
  async updateService(srv) {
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
        srv.id
      ]
    );
  }
  async deleteService(id) {
    await this.init();
    await db.execute(`DELETE FROM services WHERE id = $1`, [id]);
  }
  // Orders
  async listOrders() {
    await this.init();
    const rows = await db.query(
      `SELECT * FROM orders ORDER BY created_at DESC`
    );
    return rows.map(mapOrderRow);
  }
  async listOrdersByCustomer(customerId) {
    await this.init();
    const rows = await db.query(
      `SELECT * FROM orders WHERE customer_id = $1 ORDER BY created_at DESC`,
      [customerId]
    );
    return rows.map(mapOrderRow);
  }
  async listOrdersByProvider(providerId) {
    await this.init();
    const rows = await db.query(
      `SELECT * FROM orders WHERE provider_id = $1 ORDER BY created_at DESC`,
      [providerId]
    );
    return rows.map(mapOrderRow);
  }
  async findOrderById(id) {
    await this.init();
    const rows = await db.query(
      `SELECT * FROM orders WHERE id = $1`,
      [id]
    );
    return rows[0] ? mapOrderRow(rows[0]) : null;
  }
  async createOrder(order) {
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
        order.updatedAt
      ]
    );
  }
  async updateOrder(order) {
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
        order.id
      ]
    );
  }
  // Notifications
  async listNotificationsByUser(userId) {
    await this.init();
    const rows = await db.query(
      `SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC`,
      [userId]
    );
    return rows.map(mapNotificationRow);
  }
  async addNotification(userId, title, message, type) {
    await this.init();
    const entry = {
      id: `notif-${crypto3.randomUUID().slice(0, 8)}`,
      userId,
      title,
      message,
      type,
      read: false,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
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
        entry.createdAt
      ]
    );
    return entry;
  }
  async markNotificationsRead(userId) {
    await this.init();
    await db.execute(`UPDATE notifications SET is_read = $1 WHERE user_id = $2`, [
      true,
      userId
    ]);
  }
  // Provider <-> Admin chats
  async listProviderChats(providerId) {
    await this.init();
    const rows = providerId ? await db.query(
      `SELECT * FROM provider_chats WHERE provider_id = $1 ORDER BY created_at ASC`,
      [providerId]
    ) : await db.query(
      `SELECT * FROM provider_chats ORDER BY created_at ASC`
    );
    return rows.map(mapChatRow);
  }
  async countProviderChats(providerId) {
    await this.init();
    const rows = await db.query(
      `SELECT COUNT(*) AS cnt FROM provider_chats WHERE provider_id = $1`,
      [providerId]
    );
    return Number(rows[0]?.cnt ?? 0);
  }
  async getProviderChatCountsMap() {
    await this.init();
    const rows = await db.query(
      `SELECT provider_id, COUNT(*) AS cnt FROM provider_chats GROUP BY provider_id`
    );
    const map = {};
    for (const row of rows) {
      map[String(row.provider_id)] = Number(row.cnt);
    }
    return map;
  }
  async addProviderChat(entry) {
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
        entry.createdAt
      ]
    );
  }
  // Gallery
  async listGalleryItems() {
    await this.init();
    const rows = await db.query(
      `SELECT * FROM gallery_items ORDER BY is_work_documentation DESC, created_at DESC`
    );
    return rows.map(mapGalleryRow);
  }
  async addGalleryItem(item) {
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
        item.createdAt ?? (/* @__PURE__ */ new Date()).toISOString(),
        Boolean(item.isWorkDocumentation)
      ]
    );
  }
  // Activity Audit Logs
  async recordActivity(input, executor) {
    const entry = {
      id: `act-${crypto3.randomUUID().slice(0, 12)}`,
      actorUserId: input.actorUserId,
      actorRole: input.actorRole,
      actorName: input.actorName,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      summary: input.summary,
      metadata: input.metadata,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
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
        entry.createdAt
      ]
    );
    return entry;
  }
  async listActivityLogs(options) {
    await this.init();
    const limit = Math.min(Math.max(Number(options?.limit ?? 150), 1), 500);
    const rows = await db.query(
      `SELECT * FROM activity_logs ORDER BY created_at DESC LIMIT $1`,
      [limit]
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
        (l) => l.summary.toLowerCase().includes(q) || l.actorName.toLowerCase().includes(q) || l.entityId.toLowerCase().includes(q) || l.action.toLowerCase().includes(q)
      );
    }
    return logs;
  }
  async getStorageSummary() {
    await this.init();
    const info = db.getInfo();
    const fileRows = await db.query(
      `SELECT COUNT(*) AS cnt, COALESCE(SUM(original_bytes), 0) AS orig, COALESCE(SUM(stored_bytes), 0) AS stored FROM media_files`
    );
    const logRows = await db.query(
      `SELECT COUNT(*) AS cnt FROM activity_logs`
    );
    return {
      dialect: info.dialect,
      mode: info.mode,
      externalConnected: info.externalConnected,
      totalFiles: Number(fileRows[0]?.cnt ?? 0),
      totalOriginalBytes: Number(fileRows[0]?.orig ?? 0),
      totalStoredBytes: Number(fileRows[0]?.stored ?? 0),
      totalActivityLogs: Number(logRows[0]?.cnt ?? 0)
    };
  }
};
var repo = new MarketplaceRepository();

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
function isSafeStoredFileUrl(value) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  return /^\/api\/files\/[a-zA-Z0-9_-]+$/.test(trimmed);
}
function isSafeAvatarUrl(value) {
  if (!value || value.trim() === "") return true;
  const trimmed = value.trim();
  if (trimmed.length > 15e5) return false;
  if (isSafeStoredFileUrl(trimmed)) return true;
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
  if (isSafeStoredFileUrl(trimmed)) return trimmed;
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
var __dirname = path3.dirname(fileURLToPath(import.meta.url));
var PORT = Number(process.env.PORT) || 3e3;
var IS_PRODUCTION = process.env.NODE_ENV === "production";
var SESSION_COOKIE_NAME = "homeexa_session";
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
function maskEmailAddress(email) {
  const [local, domain] = email.split("@");
  if (!local || !domain) return email;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}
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
function isHttpsRequest(req) {
  const xfProto = String(req.headers["x-forwarded-proto"] ?? "");
  const origin = String(req.headers.origin ?? "");
  const referer = String(req.headers.referer ?? "");
  return req.secure || xfProto.includes("https") || origin.startsWith("https://") || referer.startsWith("https://");
}
function setSessionCookie(req, res, token) {
  const isHttps = isHttpsRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    `Max-Age=${30 * 24 * 60 * 60}`,
    isHttps ? "SameSite=None; Secure; Partitioned" : "SameSite=Lax"
  ];
  res.setHeader("Set-Cookie", attrs.join("; "));
}
function clearSessionCookie(req, res) {
  const isHttps = isHttpsRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "Max-Age=0",
    isHttps ? "SameSite=None; Secure; Partitioned" : "SameSite=Lax"
  ];
  res.setHeader("Set-Cookie", attrs.join("; "));
}
async function getAuthenticatedContext(req) {
  const token = extractBearerToken(req) || extractSessionCookie(req);
  const session = await repo.getSession(token);
  if (!session) return null;
  if (session.role === "admin") {
    return {
      session,
      user: await repo.getAdminPublicUser()
    };
  }
  const user = await repo.findUserById(session.userId);
  if (!user) return null;
  return { session, user: repo.toPublicUser(user) };
}
function isTrustedCookieMutation(req) {
  if (extractBearerToken(req)) return true;
  if (!extractSessionCookie(req)) return true;
  const xrw = req.headers["x-requested-with"];
  if (xrw === "XMLHttpRequest") return true;
  const origin = req.headers.origin;
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      return originHost === host;
    } catch {
      return false;
    }
  }
  return false;
}
async function startServer() {
  await repo.init();
  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "15mb" }));
  app.use(express.urlencoded({ extended: true, limit: "15mb" }));
  app.use("/api", (req, res, next) => {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
      if (!isTrustedCookieMutation(req)) {
        res.status(403).json({ error: "Permintaan lintas asal tidak diizinkan." });
        return;
      }
    }
    next();
  });
  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      brand: APP_CONFIG.brandName,
      database: db.getInfo()
    });
  });
  app.get(
    "/api/files/:id",
    asyncHandler(async (req, res) => {
      const file = await getMediaFileById(req.params.id);
      if (!file) {
        res.status(404).json({ error: "File tidak ditemukan." });
        return;
      }
      if (file.accessScope === "restricted") {
        const ctx = await getAuthenticatedContext(req);
        if (!ctx || ctx.user.role !== "admin" && ctx.user.id !== file.ownerUserId) {
          res.status(403).json({ error: "Anda tidak memiliki akses ke dokumen ini." });
          return;
        }
        res.setHeader("Cache-Control", "private, max-age=3600");
      } else {
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      }
      const safeFilename = file.originalName.replace(/[^a-zA-Z0-9._-]/g, "_") || file.id;
      res.setHeader("Content-Type", file.mimeType);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Disposition", `inline; filename="${safeFilename}"`);
      res.send(file.buffer);
    })
  );
  app.get(
    "/api/bootstrap",
    asyncHandler(async (_req, res) => {
      const [categories, allServices, allProviders, orders, galleryItems, adminCred] = await Promise.all([
        repo.listCategories(true),
        repo.listServices(),
        repo.listProviders(),
        repo.listOrders(),
        repo.listGalleryItems(),
        repo.getAdminCredential()
      ]);
      const activeProviders = allProviders.filter(
        (p) => p.verificationStatus === "approved"
      );
      const providerAreaById = new Map(allProviders.map((p) => [p.id, p.serviceArea]));
      const servicesWithLocation = allServices.filter((s) => s.active).map((s) => ({
        ...s,
        location: s.location || (s.providerId ? providerAreaById.get(s.providerId) : void 0) || "Jabodetabek"
      }));
      const completedReviews = orders.filter((o) => o.status === "completed" && o.ratingGiven && o.reviewComment).slice(0, 8).map((o) => ({
        id: o.id,
        name: o.customerName,
        role: `${o.serviceName} \xB7 ${o.providerName}`,
        rating: o.ratingGiven ?? 5,
        quote: o.reviewComment ?? "",
        photoUrl: o.reviewPhotoUrl
      }));
      res.json({
        categories,
        services: servicesWithLocation,
        providers: activeProviders,
        reviews: completedReviews,
        galleryItems: galleryItems.length > 0 ? galleryItems : APP_CONFIG.gallery.map((g) => ({ ...g, isWorkDocumentation: false })),
        authConfig: {
          hasEnvAdminPasscode: Boolean(
            process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0
          ),
          adminClaimed: Boolean(adminCred)
        }
      });
    })
  );
  app.post(
    "/api/auth/register",
    asyncHandler(async (req, res) => {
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
      if (await repo.isEmailTaken(normalizedEmail)) {
        res.status(409).json({
          error: "Email sudah terdaftar. Silakan masuk melalui halaman Login."
        });
        return;
      }
      if (cleanUsername && await repo.isUsernameTaken(cleanUsername)) {
        res.status(409).json({ error: "Username sudah digunakan akun lain." });
        return;
      }
      const { hash, salt } = hashSecret(String(password));
      const userId = `usr-${crypto4.randomUUID().slice(0, 8)}`;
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
      await repo.createUser(newUser);
      let providerProfile;
      if (role === "provider") {
        const safePreview = sanitizeDocumentPreview(documentPreview);
        let storedDocumentUrl = safePreview;
        if (safePreview && safePreview.startsWith("data:")) {
          const savedFile = await saveDataUrlToMediaFile({
            dataUrl: safePreview,
            ownerUserId: userId,
            purpose: "provider_document",
            accessScope: "restricted",
            originalName: String(documentName).trim()
          });
          if (savedFile) {
            storedDocumentUrl = savedFile.url;
          }
        }
        providerProfile = {
          id: `prov-${crypto4.randomUUID().slice(0, 8)}`,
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
          documentPreview: storedDocumentUrl,
          updatedAt: now
        };
        await repo.createProvider(providerProfile);
        await repo.addNotification(
          userId,
          "Pendaftaran Terkirim",
          "Dokumen dan profil Anda sedang menunggu pemeriksaan Admin HomeExa.",
          "info"
        );
      }
      await repo.recordActivity({
        actorUserId: userId,
        actorRole: role,
        actorName: newUser.name,
        action: "AUTH_REGISTER",
        entityType: role === "provider" ? "provider" : "user",
        entityId: providerProfile?.id ?? userId,
        summary: role === "provider" ? `${newUser.name} mendaftar sebagai Penyedia Jasa (${providerProfile?.specialty}) dengan dokumen ${providerProfile?.documentName}.` : `${newUser.name} mendaftar sebagai Customer baru.`,
        metadata: { email: normalizedEmail, role }
      });
      const token = await repo.createSession(userId, role);
      setSessionCookie(req, res, token);
      const notifications = await repo.listNotificationsByUser(userId);
      res.status(201).json({
        token,
        user: repo.toPublicUser(newUser),
        provider: providerProfile,
        notifications,
        message: role === "customer" ? "Akun Customer berhasil dibuat." : "Pendaftaran Penyedia Jasa terkirim. Data sedang diperiksa Admin.",
        role,
        verificationStatus: providerProfile?.verificationStatus,
        email: normalizedEmail
      });
    })
  );
  app.post(
    "/api/auth/login",
    asyncHandler(async (req, res) => {
      const { identifier, email, password } = req.body ?? {};
      const rawIdentifier = String(identifier ?? email ?? "").trim().toLowerCase();
      if (!rawIdentifier || !password) {
        res.status(400).json({ error: "Email/username dan kata sandi wajib diisi." });
        return;
      }
      const envAdminPass = process.env.ADMIN_PASSCODE?.trim();
      const [adminPublicUser, adminCred, adminProfile] = await Promise.all([
        repo.getAdminPublicUser(),
        repo.getAdminCredential(),
        repo.getAdminProfile()
      ]);
      const isAdminMatch = rawIdentifier === adminPublicUser.email.toLowerCase() || adminPublicUser.username && rawIdentifier === adminPublicUser.username.toLowerCase() || !adminProfile?.email && !adminCred?.email && (rawIdentifier === "admin@homeexa.id" || rawIdentifier === "admin");
      if (isAdminMatch) {
        let adminAuthenticated = false;
        if (adminCred?.passwordUpdatedViaReset) {
          adminAuthenticated = verifySecret(
            String(password),
            adminCred.passwordHash,
            adminCred.passwordSalt
          );
        } else if (envAdminPass && envAdminPass.length > 0) {
          const a = Buffer.from(String(password));
          const b = Buffer.from(envAdminPass);
          adminAuthenticated = a.length === b.length && crypto4.timingSafeEqual(a, b);
        } else if (adminCred) {
          adminAuthenticated = verifySecret(
            String(password),
            adminCred.passwordHash,
            adminCred.passwordSalt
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
        const token2 = await repo.createSession("admin-root", "admin");
        setSessionCookie(req, res, token2);
        await repo.recordActivity({
          actorUserId: "admin-root",
          actorRole: "admin",
          actorName: adminPublicUser.name,
          action: "AUTH_LOGIN",
          entityType: "session",
          entityId: "admin-root",
          summary: `${adminPublicUser.name} masuk ke Dashboard Admin.`
        });
        res.json({
          token: token2,
          user: adminPublicUser,
          notifications: []
        });
        return;
      }
      const user = await repo.findUserByIdentifier(rawIdentifier);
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
      const provider = user.role === "provider" ? await repo.findProviderByUserId(user.id) ?? void 0 : void 0;
      const token = await repo.createSession(user.id, user.role);
      setSessionCookie(req, res, token);
      const notifications = await repo.listNotificationsByUser(user.id);
      await repo.recordActivity({
        actorUserId: user.id,
        actorRole: user.role,
        actorName: user.name,
        action: "AUTH_LOGIN",
        entityType: "session",
        entityId: user.id,
        summary: `${user.name} (${user.role}) masuk ke akun.`
      });
      res.json({
        token,
        user: repo.toPublicUser(user),
        provider,
        notifications
      });
    })
  );
  app.post(
    "/api/auth/admin-claim",
    asyncHandler(async (req, res) => {
      const envAdminPass = process.env.ADMIN_PASSCODE?.trim();
      if (envAdminPass && envAdminPass.length > 0) {
        res.status(403).json({
          error: "ADMIN_PASSCODE sudah dikonfigurasi di server. Silakan login menggunakan passcode tersebut."
        });
        return;
      }
      const existingCred = await repo.getAdminCredential();
      if (existingCred) {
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
      await repo.upsertAdminCredential({
        username: cleanUsername,
        email: cleanEmail,
        passwordHash: hash,
        passwordSalt: salt,
        claimedAt: now
      });
      await repo.upsertAdminProfile({
        username: cleanUsername,
        name: cleanName,
        email: cleanEmail,
        phone: "-",
        address: "Kantor Pusat HomeExa",
        createdAt: now
      });
      await repo.recordActivity({
        actorUserId: "admin-root",
        actorRole: "admin",
        actorName: cleanName,
        action: "ADMIN_CLAIM",
        entityType: "admin",
        entityId: "admin-root",
        summary: `Akun Admin pertama kali diklaim oleh ${cleanName} (${cleanEmail}).`
      });
      const token = await repo.createSession("admin-root", "admin");
      setSessionCookie(req, res, token);
      res.status(201).json({
        token,
        user: await repo.getAdminPublicUser(),
        notifications: []
      });
    })
  );
  app.post(
    "/api/auth/demo-session",
    asyncHandler(async (req, res) => {
      const { userId } = req.body ?? {};
      const user = await repo.findUserById(String(userId ?? ""));
      if (!user || user.role !== "customer" && user.role !== "provider") {
        res.status(404).json({ error: "Akun pratinjau tidak ditemukan." });
        return;
      }
      if (user.role === "customer" && user.customerStatus === "suspended") {
        res.status(403).json({ error: "Akun Customer sedang dinonaktifkan oleh Admin." });
        return;
      }
      const provider = user.role === "provider" ? await repo.findProviderByUserId(user.id) ?? void 0 : void 0;
      const token = await repo.createSession(user.id, user.role);
      setSessionCookie(req, res, token);
      const notifications = await repo.listNotificationsByUser(user.id);
      await repo.recordActivity({
        actorUserId: user.id,
        actorRole: user.role,
        actorName: user.name,
        action: "AUTH_DEMO_SESSION",
        entityType: "session",
        entityId: user.id,
        summary: `${user.name} (${user.role}) memulai sesi pratinjau.`
      });
      res.json({
        token,
        user: repo.toPublicUser(user),
        provider,
        notifications
      });
    })
  );
  app.post(
    "/api/auth/logout",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      await repo.revokeSession(extractBearerToken(req) || extractSessionCookie(req));
      clearSessionCookie(req, res);
      if (ctx) {
        await repo.recordActivity({
          actorUserId: ctx.user.id,
          actorRole: ctx.user.role,
          actorName: ctx.user.name,
          action: "AUTH_LOGOUT",
          entityType: "session",
          entityId: ctx.user.id,
          summary: `${ctx.user.name} keluar dari sesi.`
        });
      }
      res.json({ ok: true });
    })
  );
  app.get(
    "/api/auth/me",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx) {
        res.status(401).json({ error: "Sesi tidak valid atau telah berakhir." });
        return;
      }
      const provider = ctx.user.role === "provider" ? await repo.findProviderByUserId(ctx.user.id) ?? void 0 : void 0;
      const notifications = await repo.listNotificationsByUser(ctx.user.id);
      res.json({ token: ctx.session.token, user: ctx.user, provider, notifications });
    })
  );
  app.put(
    "/api/account/profile",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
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
      const currentEmail = ctx.user.email.toLowerCase();
      const isEmailChanging = cleanEmail !== currentEmail;
      if (cleanUsername && await repo.isUsernameTaken(cleanUsername, ctx.user.id)) {
        res.status(409).json({ error: "Username tersebut sudah digunakan oleh akun lain." });
        return;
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
        const adminEmail = (await repo.getAdminPublicUser()).email.toLowerCase();
        const emailExists = await repo.isEmailTaken(cleanEmail, ctx.user.id);
        const collidesWithAdmin = ctx.user.role !== "admin" && cleanEmail === adminEmail;
        if (emailExists || collidesWithAdmin) {
          res.status(409).json({ error: "Alamat email tersebut sudah digunakan oleh akun lain." });
          return;
        }
      }
      let resolvedAvatarUrl;
      if (typeof avatarUrl === "string") {
        const trimmedAvatar = avatarUrl.trim();
        if (trimmedAvatar.startsWith("data:")) {
          const savedAvatar = await saveDataUrlToMediaFile({
            dataUrl: trimmedAvatar,
            ownerUserId: ctx.user.id,
            purpose: "avatar",
            accessScope: "public",
            originalName: `avatar-${ctx.user.id}`
          });
          resolvedAvatarUrl = savedAvatar?.url ?? trimmedAvatar;
        } else {
          resolvedAvatarUrl = trimmedAvatar || void 0;
        }
      }
      const now = (/* @__PURE__ */ new Date()).toISOString();
      if (ctx.user.role === "admin") {
        const baseAdmin = await repo.getAdminPublicUser();
        const existingCred = await repo.getAdminCredential();
        await repo.upsertAdminProfile({
          username: cleanUsername || baseAdmin.username,
          name: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          address: cleanAddress,
          avatarUrl: typeof avatarUrl === "string" ? resolvedAvatarUrl : baseAdmin.avatarUrl,
          emailUpdatedAt: isEmailChanging ? now : baseAdmin.emailUpdatedAt,
          createdAt: baseAdmin.createdAt
        });
        if (existingCred && (isEmailChanging || cleanUsername)) {
          await repo.upsertAdminCredential({
            ...existingCred,
            email: isEmailChanging ? cleanEmail : existingCred.email,
            username: cleanUsername || existingCred.username
          });
        }
        await repo.recordActivity({
          actorUserId: "admin-root",
          actorRole: "admin",
          actorName: cleanName,
          action: "PROFILE_UPDATE",
          entityType: "admin",
          entityId: "admin-root",
          summary: `${cleanName} memperbarui profil akun Admin.`,
          metadata: { emailChanged: isEmailChanging, uploadedAvatar: Boolean(resolvedAvatarUrl?.startsWith("/api/files/")) }
        });
        res.json({ user: await repo.getAdminPublicUser() });
        return;
      }
      const user = await repo.findUserById(ctx.user.id);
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
        user.avatarUrl = resolvedAvatarUrl;
      }
      if (isEmailChanging) {
        user.email = cleanEmail;
        user.emailUpdatedAt = now;
      }
      await repo.updateUser(user);
      let provider;
      if (user.role === "provider") {
        const foundProv = await repo.findProviderByUserId(user.id);
        if (foundProv) {
          foundProv.displayName = cleanName;
          if (typeof avatarUrl === "string") {
            foundProv.avatarUrl = resolvedAvatarUrl || "/src/assets/images/provider_portrait_regina_1796803096807.jpg";
          }
          foundProv.updatedAt = now;
          await repo.updateProvider(foundProv);
          provider = foundProv;
        }
      }
      await repo.recordActivity({
        actorUserId: user.id,
        actorRole: user.role,
        actorName: user.name,
        action: "PROFILE_UPDATE",
        entityType: "user",
        entityId: user.id,
        summary: `${user.name} memperbarui profil akun${isEmailChanging ? " dan alamat email" : ""}.`,
        metadata: { emailChanged: isEmailChanging }
      });
      res.json({ user: repo.toPublicUser(user), provider });
    })
  );
  app.post(
    "/api/auth/forgot-password/request",
    asyncHandler(async (req, res) => {
      const { identifier, email } = req.body ?? {};
      const normalizedIdentifier = String(identifier ?? email ?? "").trim().toLowerCase();
      if (!normalizedIdentifier) {
        res.status(400).json({ error: "Masukkan email atau username akun Anda." });
        return;
      }
      const [adminUser, adminCred, adminProfile] = await Promise.all([
        repo.getAdminPublicUser(),
        repo.getAdminCredential(),
        repo.getAdminProfile()
      ]);
      const matchesAdmin = normalizedIdentifier === adminUser.email.toLowerCase() || adminUser.username && normalizedIdentifier === adminUser.username.toLowerCase() || !adminProfile?.email && !adminCred?.email && (normalizedIdentifier === "admin@homeexa.id" || normalizedIdentifier === "admin");
      let targetType = "user";
      let userId = "";
      let role = "customer";
      let resolvedEmail = normalizedIdentifier;
      let actorName = "Pengguna";
      if (matchesAdmin) {
        const envAdminPass = process.env.ADMIN_PASSCODE?.trim();
        if (!adminCred && !(envAdminPass && envAdminPass.length > 0)) {
          res.status(403).json({
            error: "Akun Admin belum diklaim. Gunakan tab Setup Admin untuk membuat kata sandi Admin pertama kali."
          });
          return;
        }
        targetType = "admin";
        userId = "admin-root";
        role = "admin";
        resolvedEmail = adminUser.email.toLowerCase();
        actorName = adminUser.name;
      } else {
        const user = await repo.findUserByIdentifier(normalizedIdentifier);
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
        actorName = user.name;
      }
      const verificationCode = String(crypto4.randomInt(1e5, 1e6));
      const { hash, salt } = hashSecret(verificationCode);
      await repo.savePasswordResetChallenge({
        email: resolvedEmail,
        targetType,
        userId,
        role,
        codeHash: hash,
        codeSalt: salt,
        expiresAt: Date.now() + 10 * 60 * 1e3,
        attempts: 0,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      await repo.recordActivity({
        actorUserId: userId,
        actorRole: role,
        actorName,
        action: "PASSWORD_RESET_REQUEST",
        entityType: targetType,
        entityId: userId,
        summary: `Permintaan kode reset kata sandi untuk ${maskEmailAddress(resolvedEmail)}.`
      });
      res.json({
        ok: true,
        role,
        email: resolvedEmail,
        maskedEmail: maskEmailAddress(resolvedEmail),
        previewCode: verificationCode,
        expiresInMinutes: 10
      });
    })
  );
  app.post(
    "/api/auth/forgot-password/reset",
    asyncHandler(async (req, res) => {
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
      const challenge = await repo.getPasswordResetChallenge(normalizedEmail);
      if (!challenge) {
        res.status(400).json({
          error: "Permintaan reset password tidak ditemukan. Silakan minta kode verifikasi baru."
        });
        return;
      }
      if (Date.now() > challenge.expiresAt) {
        await repo.deletePasswordResetChallenge(normalizedEmail);
        res.status(400).json({
          error: "Kode verifikasi telah kedaluwarsa. Silakan minta kode baru."
        });
        return;
      }
      if (!verifySecret(cleanCode, challenge.codeHash, challenge.codeSalt)) {
        const attempts = await repo.incrementPasswordResetAttempts(normalizedEmail);
        if (attempts >= 5) {
          await repo.deletePasswordResetChallenge(normalizedEmail);
          res.status(429).json({
            error: "Terlalu banyak percobaan salah. Silakan minta kode verifikasi baru."
          });
          return;
        }
        res.status(400).json({ error: "Kode verifikasi 6 digit tidak sesuai." });
        return;
      }
      const { hash, salt } = hashSecret(cleanPassword);
      const now = (/* @__PURE__ */ new Date()).toISOString();
      let actorName = "Pengguna";
      if (challenge.targetType === "admin") {
        const [adminUser, existingCred] = await Promise.all([
          repo.getAdminPublicUser(),
          repo.getAdminCredential()
        ]);
        actorName = adminUser.name;
        await repo.upsertAdminCredential({
          username: existingCred?.username ?? adminUser.username,
          email: adminUser.email,
          passwordHash: hash,
          passwordSalt: salt,
          claimedAt: existingCred?.claimedAt ?? now,
          passwordUpdatedViaReset: true
        });
        await repo.revokeUserSessions("admin-root");
      } else {
        const user = await repo.findUserById(challenge.userId);
        if (!user) {
          await repo.deletePasswordResetChallenge(normalizedEmail);
          res.status(404).json({ error: "Akun pengguna tidak ditemukan." });
          return;
        }
        actorName = user.name;
        user.passwordHash = hash;
        user.passwordSalt = salt;
        await repo.updateUser(user);
        await repo.revokeUserSessions(user.id);
      }
      await repo.deletePasswordResetChallenge(normalizedEmail);
      await repo.recordActivity({
        actorUserId: challenge.userId,
        actorRole: challenge.role,
        actorName,
        action: "PASSWORD_RESET_COMPLETE",
        entityType: challenge.targetType,
        entityId: challenge.userId,
        summary: `Kata sandi akun ${actorName} berhasil diperbarui melalui verifikasi reset.`
      });
      res.json({
        ok: true,
        role: challenge.role,
        email: challenge.email,
        message: "Password berhasil diubah. Silakan masuk menggunakan password baru Anda."
      });
    })
  );
  app.post(
    "/api/notifications/read",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx) {
        res.status(401).json({ error: "Silakan login terlebih dahulu." });
        return;
      }
      await repo.markNotificationsRead(ctx.user.id);
      res.json({ ok: true });
    })
  );
  app.post(
    "/api/provider/resubmit",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "provider") {
        res.status(403).json({ error: "Akses khusus Penyedia Jasa." });
        return;
      }
      const provider = await repo.findProviderByUserId(ctx.user.id);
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
        if (safeRevisionPreview.startsWith("data:")) {
          const savedFile = await saveDataUrlToMediaFile({
            dataUrl: safeRevisionPreview,
            ownerUserId: ctx.user.id,
            purpose: "provider_document",
            accessScope: "restricted",
            originalName: provider.documentName
          });
          provider.documentPreview = savedFile?.url ?? safeRevisionPreview;
        } else {
          provider.documentPreview = safeRevisionPreview;
        }
      }
      provider.verificationStatus = "pending_verification";
      provider.rejectionReason = void 0;
      provider.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      await repo.updateProvider(provider);
      await repo.addNotification(
        ctx.user.id,
        "Perbaikan Data Terkirim",
        "Dokumen terbaru Anda telah dikirim ulang ke Admin untuk diverifikasi.",
        "info"
      );
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "provider",
        actorName: provider.displayName,
        action: "PROVIDER_RESUBMIT",
        entityType: "provider",
        entityId: provider.id,
        summary: `${provider.displayName} mengirim ulang data & dokumen (${provider.documentName}) untuk verifikasi Admin.`
      });
      res.json({ provider });
    })
  );
  app.post(
    "/api/bookings",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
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
      const service = await repo.findServiceById(String(serviceId ?? ""));
      if (!service || !service.active) {
        res.status(404).json({ error: "Layanan tidak ditemukan atau tidak aktif." });
        return;
      }
      const allProviders = await repo.listProviders();
      const approvedProviders = allProviders.filter(
        (p) => p.verificationStatus === "approved" && p.available
      );
      let chosenProvider = approvedProviders.find((p) => p.id === providerId);
      if (!chosenProvider && providerId === "anyone") {
        chosenProvider = approvedProviders.find((p) => p.categoryId === service.categoryId) ?? approvedProviders[0];
      }
      if (!chosenProvider) {
        res.status(400).json({
          error: "Penyedia jasa yang dipilih belum tersedia atau belum terverifikasi."
        });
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
      await repo.createOrder(order);
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "customer",
        actorName: ctx.user.name,
        action: "BOOKING_CREATE",
        entityType: "order",
        entityId: order.id,
        summary: `${ctx.user.name} membuat pesanan ${order.id} (${order.serviceName}) dengan penyedia ${chosenProvider.displayName}.`,
        metadata: { totalAmount: order.totalAmount, bookingDate: order.bookingDate }
      });
      res.status(201).json({ order });
    })
  );
  app.post(
    "/api/bookings/:id/pay",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "customer") {
        res.status(403).json({ error: "Akses ditolak." });
        return;
      }
      const order = await repo.findOrderById(req.params.id);
      if (!order || order.customerId !== ctx.user.id) {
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
        await repo.updateOrder(order);
        await repo.recordActivity({
          actorUserId: ctx.user.id,
          actorRole: "customer",
          actorName: ctx.user.name,
          action: "BOOKING_PAYMENT_FAILED",
          entityType: "order",
          entityId: order.id,
          summary: `Pembayaran pesanan ${order.id} (${order.paymentMethod}) gagal diproses.`
        });
        res.status(402).json({
          error: "Pembayaran gagal diproses oleh kanal pembayaran. Silakan ulangi pembayaran.",
          order
        });
        return;
      }
      order.status = "waiting_provider";
      order.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      await repo.updateOrder(order);
      const provider = await repo.findProviderById(order.providerId);
      if (provider) {
        await repo.addNotification(
          provider.userId,
          "Pesanan Baru Masuk",
          `${order.customerName} memesan ${order.serviceName} (${order.bookingDate}, ${order.timeSlot}).`,
          "info"
        );
      }
      await repo.addNotification(
        ctx.user.id,
        "Pembayaran Berhasil",
        `Pesanan ${order.id} telah dibuat dan diteruskan ke ${order.providerName}.`,
        "success"
      );
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "customer",
        actorName: ctx.user.name,
        action: "BOOKING_PAID",
        entityType: "order",
        entityId: order.id,
        summary: `${ctx.user.name} menyelesaikan pembayaran Rp ${order.totalAmount.toLocaleString("id-ID")} untuk pesanan ${order.id}.`,
        metadata: { paymentMethod: order.paymentMethod, totalAmount: order.totalAmount }
      });
      res.json({ order });
    })
  );
  app.get(
    "/api/bookings/mine",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "customer") {
        res.status(403).json({ error: "Akses khusus Customer." });
        return;
      }
      const orders = await repo.listOrdersByCustomer(ctx.user.id);
      res.json({ orders });
    })
  );
  app.post(
    "/api/bookings/:id/reassign",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "customer") {
        res.status(403).json({ error: "Akses khusus Customer." });
        return;
      }
      const { providerId } = req.body ?? {};
      const order = await repo.findOrderById(req.params.id);
      if (!order || order.customerId !== ctx.user.id) {
        res.status(404).json({ error: "Pesanan tidak ditemukan." });
        return;
      }
      if (order.status !== "rejected_by_provider") {
        res.status(400).json({ error: "Hanya pesanan yang ditolak penyedia yang dapat dialihkan." });
        return;
      }
      const nextProvider = await repo.findProviderById(String(providerId ?? ""));
      if (!nextProvider || nextProvider.verificationStatus !== "approved") {
        res.status(404).json({ error: "Penyedia jasa pengganti tidak valid." });
        return;
      }
      order.providerId = nextProvider.id;
      order.providerName = nextProvider.displayName;
      order.status = "waiting_provider";
      order.rejectionReason = void 0;
      order.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      await repo.updateOrder(order);
      await repo.addNotification(
        nextProvider.userId,
        "Pesanan Pengalihan Masuk",
        `${order.customerName} memilih Anda untuk ${order.serviceName} pada ${order.bookingDate}.`,
        "info"
      );
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "customer",
        actorName: ctx.user.name,
        action: "BOOKING_REASSIGN",
        entityType: "order",
        entityId: order.id,
        summary: `${ctx.user.name} mengalihkan pesanan ${order.id} ke penyedia ${nextProvider.displayName}.`
      });
      res.json({ order });
    })
  );
  app.patch(
    "/api/bookings/:id/cancel",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "customer") {
        res.status(403).json({ error: "Akses khusus Customer." });
        return;
      }
      const order = await repo.findOrderById(req.params.id);
      if (!order || order.customerId !== ctx.user.id) {
        res.status(404).json({ error: "Pesanan tidak ditemukan." });
        return;
      }
      if (!canTransitionOrderStatus(order.status, "cancelled")) {
        res.status(400).json({ error: "Pesanan pada tahap ini tidak dapat dibatalkan." });
        return;
      }
      order.status = "cancelled";
      order.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      await repo.updateOrder(order);
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "customer",
        actorName: ctx.user.name,
        action: "BOOKING_CANCEL",
        entityType: "order",
        entityId: order.id,
        summary: `${ctx.user.name} membatalkan pesanan ${order.id}.`
      });
      res.json({ order });
    })
  );
  app.post(
    "/api/bookings/:id/review",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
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
      const order = await repo.findOrderById(req.params.id);
      if (!order || order.customerId !== ctx.user.id) {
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
        const sanitized = sanitizeImageDataUrl(photoUrl);
        if (!sanitized) {
          res.status(400).json({
            error: "Format foto dokumentasi ulasan tidak valid (gunakan PNG/JPG/WEBP/GIF maks. 1,5 MB)."
          });
          return;
        }
        const saved = await saveDataUrlToMediaFile({
          dataUrl: sanitized,
          ownerUserId: ctx.user.id,
          purpose: "review_photo",
          accessScope: "public",
          originalName: `review-${order.id}.jpg`
        });
        safePhotoUrl = saved?.url ?? sanitized;
      }
      order.ratingGiven = numRating;
      order.reviewComment = String(comment || "Layanan sangat memuaskan.").trim();
      if (safePhotoUrl) {
        order.reviewPhotoUrl = safePhotoUrl;
      }
      order.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      await repo.updateOrder(order);
      const provider = await repo.findProviderById(order.providerId);
      if (provider) {
        const prevCount = Math.max(0, provider.reviewCount);
        const totalScore = provider.rating * prevCount + numRating;
        provider.reviewCount = prevCount + 1;
        provider.rating = Number((totalScore / provider.reviewCount).toFixed(1));
        provider.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        await repo.updateProvider(provider);
      }
      const service = await repo.findServiceById(order.serviceId);
      if (service) {
        const prevSrvCount = Math.max(0, service.reviewCount);
        const totalSrvScore = service.rating * prevSrvCount + numRating;
        service.reviewCount = prevSrvCount + 1;
        service.rating = Number((totalSrvScore / service.reviewCount).toFixed(1));
        await repo.updateService(service);
      }
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "customer",
        actorName: ctx.user.name,
        action: "REVIEW_SUBMIT",
        entityType: "order",
        entityId: order.id,
        summary: `${ctx.user.name} memberi rating ${numRating}\u2605 dan ulasan untuk ${order.serviceName}.`,
        metadata: { rating: numRating, hasPhoto: Boolean(safePhotoUrl) }
      });
      res.json({ order, provider, service });
    })
  );
  app.get(
    "/api/provider/dashboard",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "provider") {
        res.status(403).json({ error: "Akses khusus Penyedia Jasa." });
        return;
      }
      const provider = await repo.findProviderByUserId(ctx.user.id);
      if (!provider) {
        res.status(404).json({ error: "Profil penyedia jasa tidak ditemukan." });
        return;
      }
      const [orders, allServices, categories, notifications, chatCount] = await Promise.all([
        repo.listOrdersByProvider(provider.id),
        repo.listServices(),
        repo.listCategories(true),
        repo.listNotificationsByUser(ctx.user.id),
        repo.countProviderChats(provider.id)
      ]);
      const services = allServices.filter(
        (s) => s.providerId === provider.id || !s.providerId && s.categoryId === provider.categoryId
      );
      res.json({
        provider,
        orders,
        services,
        categories,
        notifications,
        chatCount
      });
    })
  );
  app.put(
    "/api/provider/profile",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "provider") {
        res.status(403).json({ error: "Akses khusus Penyedia Jasa." });
        return;
      }
      const provider = await repo.findProviderByUserId(ctx.user.id);
      if (!provider) {
        res.status(404).json({ error: "Profil penyedia tidak ditemukan." });
        return;
      }
      const { displayName, specialty, experienceYears, hourlyRate, serviceArea, bio, available } = req.body ?? {};
      const prevArea = provider.serviceArea;
      if (displayName) provider.displayName = String(displayName).trim();
      if (specialty) provider.specialty = String(specialty).trim();
      if (experienceYears !== void 0)
        provider.experienceYears = Math.max(0, Number(experienceYears));
      if (hourlyRate !== void 0) provider.hourlyRate = Math.max(25e3, Number(hourlyRate));
      if (serviceArea) provider.serviceArea = String(serviceArea).trim();
      if (bio) provider.bio = String(bio).trim();
      if (typeof available === "boolean") provider.available = available;
      provider.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      await repo.updateProvider(provider);
      if (serviceArea && provider.serviceArea !== prevArea) {
        const services = await repo.listServices();
        for (const srv of services) {
          if (srv.providerId === provider.id && (!srv.location || srv.location === prevArea)) {
            srv.location = provider.serviceArea;
            await repo.updateService(srv);
          }
        }
      }
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "provider",
        actorName: provider.displayName,
        action: "PROVIDER_PROFILE_UPDATE",
        entityType: "provider",
        entityId: provider.id,
        summary: `${provider.displayName} memperbarui profil layanan (${provider.serviceArea}).`
      });
      res.json({ provider });
    })
  );
  app.post(
    "/api/provider/services",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "provider") {
        res.status(403).json({ error: "Akses khusus Penyedia Jasa." });
        return;
      }
      const provider = await repo.findProviderByUserId(ctx.user.id);
      if (!provider || provider.verificationStatus !== "approved") {
        res.status(403).json({
          error: "Akun penyedia jasa harus disetujui Admin sebelum menambah layanan."
        });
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
      const cat = await repo.findCategoryById(chosenCat);
      if (!cat || !cat.active) {
        res.status(400).json({ error: "Kategori layanan yang dipilih tidak ditemukan." });
        return;
      }
      const customImage = sanitizeImageDataUrl(image);
      let resolvedImage = fallbackImageMap[chosenCat] ?? "/assets/aistudio/Gambar_1_090f4dfa.jpeg";
      if (customImage) {
        const savedImg = await saveDataUrlToMediaFile({
          dataUrl: customImage,
          ownerUserId: ctx.user.id,
          purpose: "service_image",
          accessScope: "public",
          originalName: `service-${String(name).trim().slice(0, 40)}.jpg`
        });
        resolvedImage = savedImg?.url ?? customImage;
      }
      const resolvedLocation = String(location || provider.serviceArea || "").trim();
      if (!resolvedLocation) {
        res.status(400).json({ error: "Lokasi area layanan wajib dicantumkan." });
        return;
      }
      const service = {
        id: `srv-${crypto4.randomUUID().slice(0, 8)}`,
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
        image: resolvedImage,
        active: true,
        addOns: []
      };
      await repo.createService(service);
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "provider",
        actorName: provider.displayName,
        action: "SERVICE_CREATE",
        entityType: "service",
        entityId: service.id,
        summary: `${provider.displayName} menambahkan paket layanan baru "${service.name}".`
      });
      res.status(201).json({ service });
    })
  );
  app.patch(
    "/api/provider/services/:id",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "provider") {
        res.status(403).json({ error: "Akses khusus Penyedia Jasa." });
        return;
      }
      const [provider, service] = await Promise.all([
        repo.findProviderByUserId(ctx.user.id),
        repo.findServiceById(req.params.id)
      ]);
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
      await repo.updateService(service);
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "provider",
        actorName: provider.displayName,
        action: "SERVICE_UPDATE",
        entityType: "service",
        entityId: service.id,
        summary: `${provider.displayName} memperbarui layanan "${service.name}" (status: ${service.active ? "Aktif" : "Nonaktif"}).`
      });
      res.json({ service });
    })
  );
  app.delete(
    "/api/provider/services/:id",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "provider") {
        res.status(403).json({ error: "Akses khusus Penyedia Jasa." });
        return;
      }
      const [provider, service] = await Promise.all([
        repo.findProviderByUserId(ctx.user.id),
        repo.findServiceById(req.params.id)
      ]);
      if (!provider || !service) {
        res.status(404).json({ error: "Layanan tidak ditemukan." });
        return;
      }
      if (service.providerId && service.providerId !== provider.id) {
        res.status(403).json({ error: "Anda tidak berhak menghapus layanan penyedia lain." });
        return;
      }
      await repo.deleteService(service.id);
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "provider",
        actorName: provider.displayName,
        action: "SERVICE_DELETE",
        entityType: "service",
        entityId: service.id,
        summary: `${provider.displayName} menghapus layanan "${service.name}".`
      });
      res.json({ ok: true, id: req.params.id });
    })
  );
  app.patch(
    "/api/provider/orders/:id",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "provider") {
        res.status(403).json({ error: "Akses khusus Penyedia Jasa." });
        return;
      }
      const provider = await repo.findProviderByUserId(ctx.user.id);
      if (!provider) {
        res.status(404).json({ error: "Profil penyedia tidak ditemukan." });
        return;
      }
      if (provider.verificationStatus !== "approved") {
        res.status(403).json({ error: "Akun belum diverifikasi Admin." });
        return;
      }
      const order = await repo.findOrderById(req.params.id);
      if (!order || order.providerId !== provider.id) {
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
      let storedProofUrl;
      if (targetStatus === "completed") {
        const safeCompletionProof = sanitizeImageDataUrl(completionProofUrl);
        if (!safeCompletionProof) {
          res.status(400).json({
            error: "Mohon unggah foto bukti dokumentasi hasil pekerjaan (PNG/JPG/WEBP maks. 1,5 MB) sebelum menyelesaikan layanan."
          });
          return;
        }
        const savedProof = await saveDataUrlToMediaFile({
          dataUrl: safeCompletionProof,
          ownerUserId: ctx.user.id,
          purpose: "completion_proof",
          accessScope: "public",
          originalName: `proof-${order.id}.jpg`
        });
        storedProofUrl = savedProof?.url ?? safeCompletionProof;
      }
      const now = (/* @__PURE__ */ new Date()).toISOString();
      order.status = targetStatus;
      order.updatedAt = now;
      if (targetStatus === "rejected_by_provider") {
        const reason = String(rejectionReason || "Jadwal penyedia penuh pada slot ini.").trim();
        order.rejectionReason = reason;
        await repo.updateOrder(order);
        await repo.addNotification(
          order.customerId,
          "Pesanan Ditolak Penyedia",
          `Pesanan ${order.id} ditolak oleh ${provider.displayName}: ${reason}. Anda dapat memilih penyedia lain atau membatalkan pesanan.`,
          "warning"
        );
      } else if (targetStatus === "accepted") {
        await repo.updateOrder(order);
        await repo.addNotification(
          order.customerId,
          "Pesanan Diterima Provider",
          `${provider.displayName} telah menerima pesanan ${order.id} dan siap hadir sesuai jadwal.`,
          "success"
        );
      } else if (targetStatus === "in_progress") {
        await repo.updateOrder(order);
        await repo.addNotification(
          order.customerId,
          "Layanan Sedang Dikerjakan",
          `${provider.displayName} sedang mengerjakan pesanan ${order.id}.`,
          "info"
        );
      } else if (targetStatus === "completed") {
        order.completionProofUrl = storedProofUrl;
        order.completionNote = String(completionNote ?? "").trim() || `Pengerjaan ${order.serviceName} oleh ${provider.displayName} telah selesai.`;
        order.completedAt = now;
        await repo.updateOrder(order);
        const cat = await repo.findCategoryById(order.categoryId);
        await repo.addGalleryItem({
          id: `gal-doc-${order.id}-${Date.now()}`,
          title: `${order.serviceName} \xB7 ${provider.displayName}`,
          category: cat?.name ?? "Dokumentasi Layanan",
          categoryId: order.categoryId,
          caption: order.completionNote,
          image: storedProofUrl,
          providerName: provider.displayName,
          serviceName: order.serviceName,
          createdAt: now,
          isWorkDocumentation: true
        });
        await repo.addNotification(
          order.customerId,
          "Layanan Selesai",
          `Pesanan ${order.id} telah selesai beserta dokumentasi hasil kerja. Silakan berikan penilaian untuk ${provider.displayName}.`,
          "success"
        );
      } else {
        await repo.updateOrder(order);
      }
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "provider",
        actorName: provider.displayName,
        action: "BOOKING_STATUS_UPDATE",
        entityType: "order",
        entityId: order.id,
        summary: `${provider.displayName} memperbarui status pesanan ${order.id} menjadi "${targetStatus}".`,
        metadata: { status: targetStatus, hasProof: Boolean(storedProofUrl) }
      });
      res.json({ order });
    })
  );
  app.get(
    "/api/admin/overview",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "admin") {
        res.status(403).json({ error: "Akses khusus Admin HomeExa." });
        return;
      }
      const [allUsers, providers, categories, services, orders, providerChatCounts, storage] = await Promise.all([
        repo.listUsers(),
        repo.listProviders(),
        repo.listCategories(false),
        repo.listServices(),
        repo.listOrders(),
        repo.getProviderChatCountsMap(),
        repo.getStorageSummary()
      ]);
      const customers = allUsers.filter((u) => u.role === "customer").map((u) => repo.toPublicUser(u));
      const report = computeAdminMetrics(orders, customers, providers, categories);
      res.json({
        customers,
        providers,
        categories,
        services,
        orders,
        report,
        providerChatCounts,
        storage
      });
    })
  );
  app.get(
    "/api/admin/activity-logs",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "admin") {
        res.status(403).json({ error: "Akses khusus Admin HomeExa." });
        return;
      }
      const [logs, storage] = await Promise.all([
        repo.listActivityLogs({
          role: typeof req.query.role === "string" ? req.query.role : void 0,
          action: typeof req.query.action === "string" ? req.query.action : void 0,
          query: typeof req.query.q === "string" ? req.query.q : void 0,
          limit: typeof req.query.limit === "string" ? Number(req.query.limit) : 150
        }),
        repo.getStorageSummary()
      ]);
      res.json({ logs, storage });
    })
  );
  app.patch(
    "/api/admin/customers/:id",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "admin") {
        res.status(403).json({ error: "Akses khusus Admin." });
        return;
      }
      const customer = await repo.findUserById(req.params.id);
      if (!customer || customer.role !== "customer") {
        res.status(404).json({ error: "Customer tidak ditemukan." });
        return;
      }
      const { customerStatus } = req.body ?? {};
      if (customerStatus !== "active" && customerStatus !== "suspended") {
        res.status(400).json({ error: "Status customer harus active atau suspended." });
        return;
      }
      customer.customerStatus = customerStatus;
      await repo.updateUser(customer);
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "admin",
        actorName: ctx.user.name,
        action: "ADMIN_CUSTOMER_STATUS",
        entityType: "user",
        entityId: customer.id,
        summary: `${ctx.user.name} mengubah status akun Customer ${customer.name} menjadi "${customerStatus}".`
      });
      res.json({ customer: repo.toPublicUser(customer) });
    })
  );
  app.post(
    "/api/admin/categories",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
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
        id: slug || `cat-${crypto4.randomUUID().slice(0, 6)}`,
        name: String(name).trim(),
        slug: slug || `cat-${Date.now()}`,
        summary: String(summary).trim(),
        active: true
      };
      await repo.createCategory(category);
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "admin",
        actorName: ctx.user.name,
        action: "ADMIN_CATEGORY_CREATE",
        entityType: "category",
        entityId: category.id,
        summary: `${ctx.user.name} menambahkan kategori layanan "${category.name}".`
      });
      res.status(201).json({ category });
    })
  );
  app.patch(
    "/api/admin/categories/:id",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "admin") {
        res.status(403).json({ error: "Akses khusus Admin." });
        return;
      }
      const category = await repo.findCategoryById(req.params.id);
      if (!category) {
        res.status(404).json({ error: "Kategori tidak ditemukan." });
        return;
      }
      const { active, name, summary } = req.body ?? {};
      if (typeof active === "boolean") category.active = active;
      if (name) category.name = String(name).trim();
      if (summary) category.summary = String(summary).trim();
      await repo.updateCategory(category);
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "admin",
        actorName: ctx.user.name,
        action: "ADMIN_CATEGORY_UPDATE",
        entityType: "category",
        entityId: category.id,
        summary: `${ctx.user.name} memperbarui kategori "${category.name}" (${category.active ? "Aktif" : "Nonaktif"}).`
      });
      res.json({ category });
    })
  );
  app.patch(
    "/api/admin/providers/:id/verify",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "admin") {
        res.status(403).json({ error: "Akses khusus Admin." });
        return;
      }
      const provider = await repo.findProviderById(req.params.id);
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
          res.status(400).json({
            error: "Harap isi alasan penolakan atau permintaan revisi (min. 5 karakter)."
          });
          return;
        }
        provider.verificationStatus = "rejected";
        provider.rejectionReason = reason;
        provider.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        await repo.updateProvider(provider);
        await repo.addNotification(
          provider.userId,
          "Pendaftaran Ditolak / Perlu Revisi",
          `Admin meminta perbaikan data: ${reason}`,
          "error"
        );
      } else {
        provider.verificationStatus = "approved";
        provider.rejectionReason = void 0;
        provider.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        await repo.updateProvider(provider);
        await repo.addNotification(
          provider.userId,
          "Akun Penyedia Jasa Disetujui",
          "Selamat! Dokumen Anda terverifikasi dan akun Anda telah aktif untuk menerima pesanan.",
          "success"
        );
      }
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "admin",
        actorName: ctx.user.name,
        action: "ADMIN_PROVIDER_VERIFY",
        entityType: "provider",
        entityId: provider.id,
        summary: decision === "approved" ? `${ctx.user.name} menyetujui dan mengaktifkan akun mitra ${provider.displayName}.` : `${ctx.user.name} menolak verifikasi ${provider.displayName} (${provider.rejectionReason}).`,
        metadata: { decision }
      });
      res.json({ provider });
    })
  );
  app.get(
    "/api/provider-chats/:providerId",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "admin" && ctx.user.role !== "provider") {
        res.status(403).json({
          error: "Pesan pribadi hanya dapat diakses oleh Admin dan Penyedia Jasa terkait."
        });
        return;
      }
      const provider = await repo.findProviderById(req.params.providerId);
      if (!provider) {
        res.status(404).json({ error: "Profil penyedia jasa tidak ditemukan." });
        return;
      }
      if (ctx.user.role === "provider" && provider.userId !== ctx.user.id) {
        res.status(403).json({ error: "Anda tidak memiliki akses ke percakapan penyedia lain." });
        return;
      }
      const messages = await repo.listProviderChats(provider.id);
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
    })
  );
  app.post(
    "/api/provider-chats/:providerId",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "admin" && ctx.user.role !== "provider") {
        res.status(403).json({
          error: "Pesan pribadi hanya dapat diakses oleh Admin dan Penyedia Jasa terkait."
        });
        return;
      }
      const provider = await repo.findProviderById(req.params.providerId);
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
      const senderRole = ctx.user.role === "admin" ? "admin" : "provider";
      const entry = {
        id: `pchat-${crypto4.randomUUID().slice(0, 8)}`,
        providerId: provider.id,
        senderRole,
        senderUserId: ctx.user.id,
        senderName: senderRole === "admin" ? ctx.user.name : provider.displayName,
        message: String(rawMessage).trim(),
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      await repo.addProviderChat(entry);
      if (senderRole === "admin") {
        await repo.addNotification(
          provider.userId,
          "Pesan Baru dari Admin HomeExa",
          entry.message.slice(0, 120),
          "info"
        );
      }
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: senderRole,
        actorName: entry.senderName,
        action: "PROVIDER_CHAT_SEND",
        entityType: "provider_chat",
        entityId: provider.id,
        summary: `${entry.senderName} mengirim pesan ke chat verifikasi ${provider.displayName}.`
      });
      res.status(201).json({ message: entry });
    })
  );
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
  app.post(
    "/api/recommendation",
    asyncHandler(async (req, res) => {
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
      const allServices = await repo.listServices();
      const catalogSummary = allServices.filter((s) => s.active).map(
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
    })
  );
  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path3.resolve(__dirname, "dist");
    if (fs3.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path3.join(distPath, "index.html"));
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
      if (err) {
        console.error("[HomeExa API Error]:", err);
        if (!res.headersSent) {
          res.status(500).json({
            error: "Terjadi kendala saat memproses permintaan ke database. Silakan coba lagi."
          });
        }
        return;
      }
      next();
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
