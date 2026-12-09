import { GoogleGenAI } from "@google/genai";
import crypto from "crypto";
import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { APP_CONFIG } from "./appConfig.js";
import { hashSecret, store, verifySecret } from "./server/store.js";
import type {
  BookingOrder,
  MarketplaceService,
  OrderStatus,
  ProviderProfile,
  TimePeriod,
} from "./src/types/marketplace.js";
import {
  calculateBookingTotal,
  canTransitionOrderStatus,
  computeAdminMetrics,
  validateRegistrationInput,
} from "./src/utils/marketplaceRules.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === "production";

function extractBearerToken(req: express.Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) return undefined;
  return authHeader.slice(7).trim();
}

function getAuthenticatedContext(req: express.Request) {
  const token = extractBearerToken(req);
  const session = store.getSession(token);
  if (!session) return null;

  if (session.role === "admin") {
    return {
      session,
      user: {
        id: session.userId,
        name: "Administrator HomeExa",
        email: store.getState().adminCredential?.email ?? "admin@homeexa.id",
        phone: "-",
        address: "Kantor Pusat HomeExa",
        role: "admin" as const,
        createdAt: new Date().toISOString(),
      },
    };
  }

  const user = store.getState().users.find((u) => u.id === session.userId);
  if (!user) return null;
  return { session, user: store.toPublicUser(user) };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "4mb" }));

  // Health endpoint
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, brand: APP_CONFIG.brandName });
  });

  // Public bootstrap data for marketplace discovery
  app.get("/api/bootstrap", (_req, res) => {
    const state = store.getState();
    const activeProviders = state.providers.filter(
      (p) => p.verificationStatus === "approved",
    );
    const completedReviews = state.orders
      .filter((o) => o.status === "completed" && o.ratingGiven && o.reviewComment)
      .slice(0, 8)
      .map((o) => ({
        id: o.id,
        name: o.customerName,
        role: `${o.serviceName} · ${o.providerName}`,
        rating: o.ratingGiven ?? 5,
        quote: o.reviewComment ?? "",
      }));

    res.json({
      categories: state.categories.filter((c) => c.active),
      services: state.services.filter((s) => s.active),
      providers: activeProviders,
      reviews: completedReviews,
      authConfig: {
        hasEnvAdminPasscode: Boolean(
          process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0,
        ),
        adminClaimed: Boolean(state.adminCredential),
      },
    });
  });

  // Flowchart 1 & 3: Registration (Customer or Provider with Document Upload)
  app.post("/api/auth/register", (req, res) => {
    const {
      role,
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
      documentPreview,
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
      specialty: specialty ? String(specialty) : undefined,
      categoryId: categoryId ? String(categoryId) : undefined,
      experienceYears: experienceYears !== undefined ? Number(experienceYears) : undefined,
      hourlyRate: hourlyRate !== undefined ? Number(hourlyRate) : undefined,
      documentName: documentName ? String(documentName) : undefined,
    });

    if (errors.length > 0) {
      res.status(400).json({ error: errors[0], errors });
      return;
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const state = store.getState();
    const existing = state.users.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (existing) {
      res.status(409).json({ error: "Email sudah terdaftar. Silakan masuk melalui halaman Login." });
      return;
    }

    const { hash, salt } = hashSecret(String(password));
    const userId = `usr-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();

    state.users.push({
      id: userId,
      name: String(name).trim(),
      email: normalizedEmail,
      phone: String(phone).trim(),
      address: String(address).trim(),
      role,
      customerStatus: role === "customer" ? "active" : undefined,
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: now,
    });

    let providerProfile: ProviderProfile | undefined;
    if (role === "provider") {
      const safePreview =
        typeof documentPreview === "string" &&
        (documentPreview.startsWith("data:image/") || documentPreview.startsWith("data:application/pdf"))
          ? documentPreview.slice(0, 400_000)
          : undefined;

      providerProfile = {
        id: `prov-${crypto.randomUUID().slice(0, 8)}`,
        userId,
        displayName: String(name).trim(),
        categoryId: String(categoryId),
        specialty: String(specialty).trim(),
        experienceYears: Number(experienceYears),
        hourlyRate: Number(hourlyRate),
        serviceArea: String(serviceArea || address).trim(),
        bio: String(bio || `${specialty} berpengalaman dan terverifikasi.`).trim(),
        avatarUrl: "/src/assets/images/provider_portrait_regina_1796803096807.jpg",
        rating: 5.0,
        reviewCount: 0,
        available: true,
        verificationStatus: "pending_verification",
        documentName: String(documentName).trim(),
        documentType: String(documentType || "application/pdf"),
        documentPreview: safePreview,
        updatedAt: now,
      };
      state.providers.push(providerProfile);
      store.addNotification(
        userId,
        "Pendaftaran Terkirim",
        "Dokumen dan profil Anda sedang menunggu pemeriksaan Admin HomeExa.",
        "info",
      );
    }

    store.save();

    res.status(201).json({
      message:
        role === "customer"
          ? "Akun Customer berhasil dibuat. Silakan login untuk mulai memesan."
          : "Pendaftaran Penyedia Jasa terkirim. Data sedang diperiksa Admin.",
      role,
      verificationStatus: providerProfile?.verificationStatus,
      email: normalizedEmail,
    });
  });

  // Flowchart 1: Login (Customer / Provider / Admin)
  app.post("/api/auth/login", (req, res) => {
    const { email, password } = req.body ?? {};
    if (!email || !password) {
      res.status(400).json({ error: "Email dan kata sandi wajib diisi." });
      return;
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const state = store.getState();

    // Check Admin login if email matches admin or admin@homeexa.id
    const envAdminPass = process.env.ADMIN_PASSCODE?.trim();
    const isAdminEmail =
      normalizedEmail === "admin@homeexa.id" ||
      (state.adminCredential && state.adminCredential.email.toLowerCase() === normalizedEmail);

    if (isAdminEmail) {
      let adminAuthenticated = false;
      if (envAdminPass && envAdminPass.length > 0) {
        const a = Buffer.from(String(password));
        const b = Buffer.from(envAdminPass);
        adminAuthenticated = a.length === b.length && crypto.timingSafeEqual(a, b);
      } else if (state.adminCredential) {
        adminAuthenticated = verifySecret(
          String(password),
          state.adminCredential.passwordHash,
          state.adminCredential.passwordSalt,
        );
      } else {
        res.status(403).json({
          error: "Akun Admin belum diklaim. Gunakan tab Setup Admin untuk mengatur kata sandi Admin pertama kali.",
        });
        return;
      }

      if (!adminAuthenticated) {
        res.status(401).json({ error: "Kredensial Admin tidak sesuai." });
        return;
      }

      const token = store.createSession("admin-root", "admin");
      res.json({
        token,
        user: {
          id: "admin-root",
          name: "Administrator HomeExa",
          email: state.adminCredential?.email ?? "admin@homeexa.id",
          phone: "-",
          address: "Kantor Pusat HomeExa",
          role: "admin",
          createdAt: new Date().toISOString(),
        },
        notifications: [],
      });
      return;
    }

    const user = state.users.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (!user || !user.passwordHash || !user.passwordSalt) {
      res.status(401).json({
        error: "Email atau kata sandi salah. Jika menggunakan akun pratinjau, gunakan tombol Masuk Cepat.",
      });
      return;
    }

    if (!verifySecret(String(password), user.passwordHash, user.passwordSalt)) {
      res.status(401).json({ error: "Email atau kata sandi salah." });
      return;
    }

    if (user.role === "customer" && user.customerStatus === "suspended") {
      res.status(403).json({ error: "Akun Customer Anda sedang dinonaktifkan oleh Admin." });
      return;
    }

    const provider =
      user.role === "provider"
        ? state.providers.find((p) => p.userId === user.id)
        : undefined;

    const token = store.createSession(user.id, user.role);
    const notifications = state.notifications.filter((n) => n.userId === user.id);

    res.json({
      token,
      user: store.toPublicUser(user),
      provider,
      notifications,
    });
  });

  // First-run Admin setup/claim (only when ADMIN_PASSCODE unset and no adminCredential saved yet)
  app.post("/api/auth/admin-claim", (req, res) => {
    const state = store.getState();
    const envAdminPass = process.env.ADMIN_PASSCODE?.trim();
    if (envAdminPass && envAdminPass.length > 0) {
      res.status(403).json({
        error: "ADMIN_PASSCODE sudah dikonfigurasi di server. Silakan login menggunakan passcode tersebut.",
      });
      return;
    }
    if (state.adminCredential) {
      res.status(409).json({
        error: "Akun Admin sudah diklaim sebelumnya. Silakan login dengan kata sandi Admin Anda.",
      });
      return;
    }

    const { email, password } = req.body ?? {};
    const cleanEmail = String(email || "admin@homeexa.id").trim().toLowerCase();
    const cleanPassword = String(password || "");
    if (cleanPassword.length < 6) {
      res.status(400).json({ error: "Kata sandi Admin minimal 6 karakter." });
      return;
    }

    const { hash, salt } = hashSecret(cleanPassword);
    state.adminCredential = {
      email: cleanEmail,
      passwordHash: hash,
      passwordSalt: salt,
      claimedAt: new Date().toISOString(),
    };
    store.save();

    const token = store.createSession("admin-root", "admin");
    res.status(201).json({
      token,
      user: {
        id: "admin-root",
        name: "Administrator HomeExa",
        email: cleanEmail,
        phone: "-",
        address: "Kantor Pusat HomeExa",
        role: "admin",
        createdAt: new Date().toISOString(),
      },
      notifications: [],
    });
  });

  // Preview quick-session for non-admin Customer / Provider personas (zero hardcoded passwords)
  app.post("/api/auth/demo-session", (req, res) => {
    const { userId } = req.body ?? {};
    const state = store.getState();
    const user = state.users.find(
      (u) => u.id === userId && (u.role === "customer" || u.role === "provider"),
    );
    if (!user) {
      res.status(404).json({ error: "Akun pratinjau tidak ditemukan." });
      return;
    }
    if (user.role === "customer" && user.customerStatus === "suspended") {
      res.status(403).json({ error: "Akun Customer sedang dinonaktifkan oleh Admin." });
      return;
    }
    const provider =
      user.role === "provider"
        ? state.providers.find((p) => p.userId === user.id)
        : undefined;
    const token = store.createSession(user.id, user.role);
    const notifications = state.notifications.filter((n) => n.userId === user.id);

    res.json({
      token,
      user: store.toPublicUser(user),
      provider,
      notifications,
    });
  });

  app.post("/api/auth/logout", (req, res) => {
    store.revokeSession(extractBearerToken(req));
    res.json({ ok: true });
  });

  app.get("/api/auth/me", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx) {
      res.status(401).json({ error: "Sesi tidak valid atau telah berakhir." });
      return;
    }
    const state = store.getState();
    const provider =
      ctx.user.role === "provider"
        ? state.providers.find((p) => p.userId === ctx.user.id)
        : undefined;
    const notifications = state.notifications.filter((n) => n.userId === ctx.user.id);
    res.json({ user: ctx.user, provider, notifications });
  });

  // Mark notifications read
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

  // Flowchart 1 (D) & Flowchart 3 (B): Rejected Provider revises data & resubmits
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
      documentPreview,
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
    if (
      typeof documentPreview === "string" &&
      (documentPreview.startsWith("data:image/") || documentPreview.startsWith("data:application/pdf"))
    ) {
      provider.documentPreview = documentPreview.slice(0, 400_000);
    }
    provider.verificationStatus = "pending_verification";
    provider.rejectionReason = undefined;
    provider.updatedAt = new Date().toISOString();

    store.addNotification(
      ctx.user.id,
      "Perbaikan Data Terkirim",
      "Dokumen terbaru Anda telah dikirim ulang ke Admin untuk diverifikasi.",
      "info",
    );
    store.save();

    res.json({ provider });
  });

  // Flowchart 2: Customer Booking Creation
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
      notes,
      selectedAddOnIds,
      paymentMethod,
    } = req.body ?? {};

    const state = store.getState();
    const service = state.services.find((s) => s.id === serviceId && s.active);
    if (!service) {
      res.status(404).json({ error: "Layanan tidak ditemukan atau tidak aktif." });
      return;
    }

    const approvedProviders = state.providers.filter(
      (p) => p.verificationStatus === "approved" && p.available,
    );
    let chosenProvider = approvedProviders.find((p) => p.id === providerId);
    if (!chosenProvider && providerId === "anyone") {
      chosenProvider =
        approvedProviders.find((p) => p.categoryId === service.categoryId) ??
        approvedProviders[0];
    }
    if (!chosenProvider) {
      res.status(400).json({ error: "Penyedia jasa yang dipilih belum tersedia atau belum terverifikasi." });
      return;
    }

    if (!bookingDate || !timeSlot || !address || String(address).trim().length < 6) {
      res.status(400).json({ error: "Tanggal, jam kunjungan, dan alamat lengkap wajib diisi." });
      return;
    }

    const validPeriods: TimePeriod[] = ["Morning", "Afternoon", "Night"];
    const safePeriod: TimePeriod = validPeriods.includes(timePeriod) ? timePeriod : "Morning";

    const addOnIdList = Array.isArray(selectedAddOnIds) ? selectedAddOnIds : [];
    const selectedAddOns = service.addOns.filter((a) => addOnIdList.includes(a.id));
    const safeHours = Math.max(1, Math.min(8, Number(hours) || service.durationHours || 2));
    const breakdown = calculateBookingTotal(service.price, safeHours, selectedAddOns);
    const now = new Date().toISOString();

    const order: BookingOrder = {
      id: `HX-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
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
      notes: String(notes ?? "").trim(),
      selectedAddOns,
      baseSubtotal: breakdown.baseSubtotal,
      addOnsSubtotal: breakdown.addOnsSubtotal,
      platformFee: breakdown.platformFee,
      totalAmount: breakdown.totalAmount,
      paymentMethod: String(paymentMethod || "QRIS Instan"),
      status: "pending_payment",
      createdAt: now,
      updatedAt: now,
    };

    state.orders.unshift(order);
    store.save();
    res.status(201).json({ order });
  });

  // Flowchart 2: Customer Payment (supports success or simulated failure -> Ulangi Pembayaran)
  app.post("/api/bookings/:id/pay", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx || ctx.user.role !== "customer") {
      res.status(403).json({ error: "Akses ditolak." });
      return;
    }

    const state = store.getState();
    const order = state.orders.find(
      (o) => o.id === req.params.id && o.customerId === ctx.user.id,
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
      order.updatedAt = new Date().toISOString();
      store.save();
      res.status(402).json({
        error: "Pembayaran gagal diproses oleh kanal pembayaran. Silakan ulangi pembayaran.",
        order,
      });
      return;
    }

    order.status = "waiting_provider";
    order.updatedAt = new Date().toISOString();

    const provider = state.providers.find((p) => p.id === order.providerId);
    if (provider) {
      store.addNotification(
        provider.userId,
        "Pesanan Baru Masuk",
        `${order.customerName} memesan ${order.serviceName} (${order.bookingDate}, ${order.timeSlot}).`,
        "info",
      );
    }
    store.addNotification(
      ctx.user.id,
      "Pembayaran Berhasil",
      `Pesanan ${order.id} telah dibuat dan diteruskan ke ${order.providerName}.`,
      "success",
    );
    store.save();

    res.json({ order });
  });

  // Flowchart 2: Customer views their own bookings
  app.get("/api/bookings/mine", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx || ctx.user.role !== "customer") {
      res.status(403).json({ error: "Akses khusus Customer." });
      return;
    }
    const orders = store.getState().orders.filter((o) => o.customerId === ctx.user.id);
    res.json({ orders });
  });

  // Flowchart 2: Customer reassigns another provider when rejected
  app.post("/api/bookings/:id/reassign", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx || ctx.user.role !== "customer") {
      res.status(403).json({ error: "Akses khusus Customer." });
      return;
    }
    const { providerId } = req.body ?? {};
    const state = store.getState();
    const order = state.orders.find(
      (o) => o.id === req.params.id && o.customerId === ctx.user.id,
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
      (p) => p.id === providerId && p.verificationStatus === "approved",
    );
    if (!nextProvider) {
      res.status(404).json({ error: "Penyedia jasa pengganti tidak valid." });
      return;
    }

    order.providerId = nextProvider.id;
    order.providerName = nextProvider.displayName;
    order.status = "waiting_provider";
    order.rejectionReason = undefined;
    order.updatedAt = new Date().toISOString();

    store.addNotification(
      nextProvider.userId,
      "Pesanan Pengalihan Masuk",
      `${order.customerName} memilih Anda untuk ${order.serviceName} pada ${order.bookingDate}.`,
      "info",
    );
    store.save();
    res.json({ order });
  });

  // Flowchart 2: Customer cancels order
  app.patch("/api/bookings/:id/cancel", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx || ctx.user.role !== "customer") {
      res.status(403).json({ error: "Akses khusus Customer." });
      return;
    }
    const state = store.getState();
    const order = state.orders.find(
      (o) => o.id === req.params.id && o.customerId === ctx.user.id,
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
    order.updatedAt = new Date().toISOString();
    store.save();
    res.json({ order });
  });

  // Flowchart 2: Customer submits rating & review after completion
  app.post("/api/bookings/:id/review", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx || ctx.user.role !== "customer") {
      res.status(403).json({ error: "Akses khusus Customer." });
      return;
    }
    const { rating, comment } = req.body ?? {};
    const numRating = Number(rating);
    if (!Number.isFinite(numRating) || numRating < 1 || numRating > 5) {
      res.status(400).json({ error: "Rating harus bernilai antara 1 hingga 5." });
      return;
    }
    const state = store.getState();
    const order = state.orders.find(
      (o) => o.id === req.params.id && o.customerId === ctx.user.id,
    );
    if (!order) {
      res.status(404).json({ error: "Pesanan tidak ditemukan." });
      return;
    }
    if (order.status !== "completed") {
      res.status(400).json({ error: "Penilaian hanya dapat diberikan setelah layanan selesai." });
      return;
    }

    order.ratingGiven = numRating;
    order.reviewComment = String(comment || "Layanan sangat memuaskan.").trim();
    order.updatedAt = new Date().toISOString();

    const provider = state.providers.find((p) => p.id === order.providerId);
    if (provider) {
      const totalScore = provider.rating * provider.reviewCount + numRating;
      provider.reviewCount += 1;
      provider.rating = Number((totalScore / provider.reviewCount).toFixed(1));
    }

    store.save();
    res.json({ order, provider });
  });

  // Flowchart 4: Provider Dashboard, Profile, Services & Orders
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
      (s) => s.providerId === provider.id || s.categoryId === provider.categoryId,
    );
    const notifications = state.notifications.filter((n) => n.userId === ctx.user.id);

    res.json({
      provider,
      orders,
      services,
      categories: state.categories,
      notifications,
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

    const { displayName, specialty, experienceYears, hourlyRate, serviceArea, bio, available } =
      req.body ?? {};
    if (displayName) provider.displayName = String(displayName).trim();
    if (specialty) provider.specialty = String(specialty).trim();
    if (experienceYears !== undefined) provider.experienceYears = Math.max(0, Number(experienceYears));
    if (hourlyRate !== undefined) provider.hourlyRate = Math.max(25000, Number(hourlyRate));
    if (serviceArea) provider.serviceArea = String(serviceArea).trim();
    if (bio) provider.bio = String(bio).trim();
    if (typeof available === "boolean") provider.available = available;
    provider.updatedAt = new Date().toISOString();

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

    const { name, categoryId, price, unit, durationHours, description } = req.body ?? {};
    if (!name || !price || !description) {
      res.status(400).json({ error: "Nama layanan, tarif, dan deskripsi wajib diisi." });
      return;
    }

    const fallbackImageMap: Record<string, string> = {
      "home-cleaning": "/src/assets/images/service_home_cleaning_1796803097534.jpg",
      "ac-maintenance": "/src/assets/images/service_ac_maintenance_1796803097457.jpg",
      "balcony-garden": "/src/assets/images/service_balcony_cleaning_1796803095807.jpg",
      "ironing-laundry": "/src/assets/images/service_ironing_laundry_1796803097203.jpg",
    };

    const chosenCat = String(categoryId || provider.categoryId);
    const service: MarketplaceService = {
      id: `srv-${crypto.randomUUID().slice(0, 8)}`,
      categoryId: chosenCat,
      providerId: provider.id,
      name: String(name).trim(),
      price: Math.max(25000, Number(price)),
      unit: String(unit || "jam"),
      durationHours: Math.max(1, Number(durationHours) || 2),
      rating: provider.rating,
      reviewCount: 0,
      description: String(description).trim(),
      image: fallbackImageMap[chosenCat] ?? "/src/assets/images/service_home_cleaning_1796803097534.jpg",
      active: true,
      addOns: [],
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
    const { active, price, name } = req.body ?? {};
    if (typeof active === "boolean") service.active = active;
    if (price !== undefined) service.price = Math.max(25000, Number(price));
    if (name) service.name = String(name).trim();
    store.save();
    res.json({ service });
  });

  // Flowchart 4: Provider accepts, rejects, starts work, or completes an order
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
      (o) => o.id === req.params.id && o.providerId === provider.id,
    );
    if (!order) {
      res.status(404).json({ error: "Pesanan tidak ditemukan." });
      return;
    }

    const { nextStatus, rejectionReason } = req.body ?? {};
    const targetStatus = nextStatus as OrderStatus;
    if (!canTransitionOrderStatus(order.status, targetStatus)) {
      res.status(400).json({
        error: `Perubahan status dari ${order.status} ke ${targetStatus} tidak valid.`,
      });
      return;
    }

    order.status = targetStatus;
    order.updatedAt = new Date().toISOString();

    if (targetStatus === "rejected_by_provider") {
      const reason = String(rejectionReason || "Jadwal penyedia penuh pada slot ini.").trim();
      order.rejectionReason = reason;
      store.addNotification(
        order.customerId,
        "Pesanan Ditolak Penyedia",
        `Pesanan ${order.id} ditolak oleh ${provider.displayName}: ${reason}. Anda dapat memilih penyedia lain atau membatalkan pesanan.`,
        "warning",
      );
    } else if (targetStatus === "accepted") {
      store.addNotification(
        order.customerId,
        "Pesanan Diterima",
        `${provider.displayName} telah menerima pesanan ${order.id} dan siap hadir sesuai jadwal.`,
        "success",
      );
    } else if (targetStatus === "in_progress") {
      store.addNotification(
        order.customerId,
        "Layanan Sedang Dikerjakan",
        `${provider.displayName} sedang mengerjakan pesanan ${order.id}.`,
        "info",
      );
    } else if (targetStatus === "completed") {
      store.addNotification(
        order.customerId,
        "Layanan Selesai",
        `Pesanan ${order.id} telah selesai. Silakan berikan penilaian untuk ${provider.displayName}.`,
        "success",
      );
    }

    store.save();
    res.json({ order });
  });

  // Flowchart 5: Admin Console Overview (Customer, Layanan, Pesanan, Laporan, Provider)
  app.get("/api/admin/overview", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx || ctx.user.role !== "admin") {
      res.status(403).json({ error: "Akses khusus Admin HomeExa." });
      return;
    }
    const state = store.getState();
    const customers = state.users
      .filter((u) => u.role === "customer")
      .map((u) => store.toPublicUser(u));
    const report = computeAdminMetrics(
      state.orders,
      customers,
      state.providers,
      state.categories,
    );

    res.json({
      customers,
      providers: state.providers,
      categories: state.categories,
      services: state.services,
      orders: state.orders,
      report,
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
      (u) => u.id === req.params.id && u.role === "customer",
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
    const slug = String(name)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const category = {
      id: slug || `cat-${crypto.randomUUID().slice(0, 6)}`,
      name: String(name).trim(),
      slug: slug || `cat-${Date.now()}`,
      summary: String(summary).trim(),
      active: true,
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

  // Flowchart 5 (V): Admin inspects provider documents and approves or rejects with reason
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
      provider.updatedAt = new Date().toISOString();
      store.addNotification(
        provider.userId,
        "Pendaftaran Ditolak / Perlu Revisi",
        `Admin meminta perbaikan data: ${reason}`,
        "error",
      );
    } else {
      provider.verificationStatus = "approved";
      provider.rejectionReason = undefined;
      provider.updatedAt = new Date().toISOString();
      store.addNotification(
        provider.userId,
        "Akun Penyedia Jasa Disetujui",
        "Selamat! Dokumen Anda terverifikasi dan akun Anda telah aktif untuk menerima pesanan.",
        "success",
      );
    }

    store.save();
    res.json({ provider });
  });

  // Gemini AI Recommendation Endpoint (/api/recommendation POST)
  app.post("/api/recommendation", async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error:
          "Layanan Konsultan AI belum aktif karena GEMINI_API_KEY belum terpasang di Settings > Secrets.",
      });
      return;
    }

    const { message, history } = req.body ?? {};
    if (!message || String(message).trim().length === 0) {
      res.status(400).json({ error: "Pertanyaan tidak boleh kosong." });
      return;
    }

    const state = store.getState();
    const catalogSummary = state.services
      .filter((s) => s.active)
      .map(
        (s) =>
          `- ${s.name} (Rp ${s.price.toLocaleString("id-ID")}/${s.unit}, durasi ${s.durationHours} jam, rating ${s.rating}): ${s.description}`,
      )
      .join("\n");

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
            "User-Agent": "aistudio-build",
          },
        },
      });

      const conversationContext = Array.isArray(history)
        ? history
            .slice(-6)
            .map((m: { role?: string; text?: string }) =>
              `${m.role === "user" ? "Pelanggan" : "Konsultan"}: ${String(m.text ?? "")}`,
            )
            .join("\n")
        : "";

      const promptText = conversationContext
        ? `${conversationContext}\nPelanggan: ${String(message).trim()}`
        : String(message).trim();

      let reply = "";
      const candidateModels = ["gemini-4-hydrogen", "gemini-2.5-flash"];
      let lastError: unknown = null;

      for (const modelName of candidateModels) {
        try {
          const response = await ai.models.generateContent({
            model: modelName,
            contents: promptText,
            config: {
              systemInstruction,
            },
          });
          const text = response.text?.trim();
          if (text) {
            reply = text;
            break;
          }
        } catch (modelErr: unknown) {
          lastError = modelErr;
        }
      }

      if (!reply) {
        const rawMsg = lastError instanceof Error ? lastError.message : "";
        const isHighDemand =
          rawMsg.includes("503") ||
          rawMsg.includes("UNAVAILABLE") ||
          rawMsg.includes("429") ||
          rawMsg.toLowerCase().includes("high demand");
        res.status(503).json({
          error: isHighDemand
            ? "Layanan Konsultan AI sedang menerima banyak permintaan. Silakan coba kirim ulang pertanyaan Anda beberapa detik lagi."
            : "Konsultan AI belum dapat memproses pertanyaan saat ini. Silakan coba kembali sebentar lagi.",
        });
        return;
      }

      res.json({ reply });
    } catch {
      res.status(502).json({
        error: "Terjadi gangguan koneksi ke layanan Konsultan AI. Silakan coba kembali sebentar lagi.",
      });
    }
  });

  // Frontend serving: Vite middleware in development, static dist/ + SPA fallback in production
  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`${APP_CONFIG.brandName} server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
