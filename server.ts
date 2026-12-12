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
  canChangeEmail,
  canTransitionOrderStatus,
  computeAdminMetrics,
  formatRemainingCooldown,
  isSafeAvatarUrl,
  parseReverseGeocodePayload,
  sanitizeDocumentPreview,
  sanitizeImageDataUrl,
  sanitizeLocationCoords,
  validateProfileUpdateInput,
  validateProviderChatMessage,
  validateRegistrationInput,
} from "./src/utils/marketplaceRules.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === "production";

interface PasswordResetChallenge {
  targetType: "user" | "admin";
  userId: string;
  role: "customer" | "provider" | "admin";
  email: string;
  codeHash: string;
  codeSalt: string;
  expiresAt: number;
  attempts: number;
}

const passwordResetChallenges = new Map<string, PasswordResetChallenge>();

function maskEmailAddress(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return email;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

const SESSION_COOKIE_NAME = "homeexa_session";

function extractBearerToken(req: express.Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) return undefined;
  return authHeader.slice(7).trim();
}

function extractSessionCookie(req: express.Request): string | undefined {
  const raw = req.headers.cookie;
  if (!raw) return undefined;
  const parts = raw.split(";");
  for (const part of parts) {
    const eqIdx = part.indexOf("=");
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === SESSION_COOKIE_NAME) {
      return decodeURIComponent(part.slice(eqIdx + 1).trim());
    }
  }
  return undefined;
}

function isHttpsRequest(req: express.Request): boolean {
  const xfProto = String(req.headers["x-forwarded-proto"] ?? "");
  const origin = String(req.headers.origin ?? "");
  const referer = String(req.headers.referer ?? "");
  return (
    req.secure ||
    xfProto.includes("https") ||
    origin.startsWith("https://") ||
    referer.startsWith("https://")
  );
}

function setSessionCookie(req: express.Request, res: express.Response, token: string): void {
  const isHttps = isHttpsRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    `Max-Age=${30 * 24 * 60 * 60}`,
    isHttps ? "SameSite=None; Secure" : "SameSite=Lax",
  ];
  res.setHeader("Set-Cookie", attrs.join("; "));
}

function clearSessionCookie(req: express.Request, res: express.Response): void {
  const isHttps = isHttpsRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "Max-Age=0",
    isHttps ? "SameSite=None; Secure" : "SameSite=Lax",
  ];
  res.setHeader("Set-Cookie", attrs.join("; "));
}

function getAuthenticatedContext(req: express.Request) {
  const token = extractBearerToken(req) || extractSessionCookie(req);
  const session = store.getSession(token);
  if (!session) return null;

  if (session.role === "admin") {
    return {
      session,
      user: store.getAdminPublicUser(),
    };
  }

  const user = store.getState().users.find((u) => u.id === session.userId);
  if (!user) return null;
  return { session, user: store.toPublicUser(user) };
}

async function startServer() {
  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "15mb" }));
  app.use(express.urlencoded({ extended: true, limit: "15mb" }));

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
    const providerAreaById = new Map(state.providers.map((p) => [p.id, p.serviceArea]));
    const servicesWithLocation = state.services
      .filter((s) => s.active)
      .map((s) => ({
        ...s,
        location:
          s.location ||
          (s.providerId ? providerAreaById.get(s.providerId) : undefined) ||
          "Jabodetabek",
      }));

    const completedReviews = state.orders
      .filter((o) => o.status === "completed" && o.ratingGiven && o.reviewComment)
      .slice(0, 8)
      .map((o) => ({
        id: o.id,
        name: o.customerName,
        role: `${o.serviceName} · ${o.providerName}`,
        rating: o.ratingGiven ?? 5,
        quote: o.reviewComment ?? "",
        photoUrl: o.reviewPhotoUrl,
      }));

    res.json({
      categories: state.categories.filter((c) => c.active),
      services: servicesWithLocation,
      providers: activeProviders,
      reviews: completedReviews,
      galleryItems:
        state.galleryItems && state.galleryItems.length > 0
          ? state.galleryItems
          : APP_CONFIG.gallery.map((g) => ({ ...g, isWorkDocumentation: false })),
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
    const cleanUsername = String(username ?? "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, "");
    const state = store.getState();
    const existing = state.users.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (existing) {
      res.status(409).json({ error: "Email sudah terdaftar. Silakan masuk melalui halaman Login." });
      return;
    }
    if (cleanUsername) {
      const existingUsername = state.users.find(
        (u) => u.username?.toLowerCase() === cleanUsername,
      );
      if (existingUsername) {
        res.status(409).json({ error: "Username sudah digunakan akun lain." });
        return;
      }
    }

    const { hash, salt } = hashSecret(String(password));
    const userId = `usr-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();

    const newUser = {
      id: userId,
      username: cleanUsername || undefined,
      name: String(name).trim(),
      email: normalizedEmail,
      phone: String(phone).trim(),
      address: String(address).trim(),
      role,
      customerStatus: role === "customer" ? ("active" as const) : undefined,
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: now,
    };
    state.users.push(newUser);

    let providerProfile: ProviderProfile | undefined;
    if (role === "provider") {
      const safePreview = sanitizeDocumentPreview(documentPreview);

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

    const token = store.createSession(userId, role);
    setSessionCookie(req, res, token);
    const notifications = state.notifications.filter((n) => n.userId === userId);

    res.status(201).json({
      token,
      user: store.toPublicUser(newUser),
      provider: providerProfile,
      notifications,
      message:
        role === "customer"
          ? "Akun Customer berhasil dibuat."
          : "Pendaftaran Penyedia Jasa terkirim. Data sedang diperiksa Admin.",
      role,
      verificationStatus: providerProfile?.verificationStatus,
      email: normalizedEmail,
    });
  });

  // Flowchart 1: Login (Customer / Provider / Admin)
  app.post("/api/auth/login", (req, res) => {
    const { identifier, email, password } = req.body ?? {};
    const rawIdentifier = String(identifier ?? email ?? "").trim().toLowerCase();
    if (!rawIdentifier || !password) {
      res.status(400).json({ error: "Email/username dan kata sandi wajib diisi." });
      return;
    }

    const state = store.getState();

    // Check Admin login against configured/stored admin email or username
    const envAdminPass = process.env.ADMIN_PASSCODE?.trim();
    const adminPublicUser = store.getAdminPublicUser();
    const isAdminMatch =
      rawIdentifier === adminPublicUser.email.toLowerCase() ||
      (adminPublicUser.username && rawIdentifier === adminPublicUser.username.toLowerCase()) ||
      (!state.adminProfile?.email &&
        !state.adminCredential?.email &&
        (rawIdentifier === "admin@homeexa.id" || rawIdentifier === "admin"));

    if (isAdminMatch) {
      let adminAuthenticated = false;
      if (state.adminCredential?.passwordUpdatedViaReset) {
        adminAuthenticated = verifySecret(
          String(password),
          state.adminCredential.passwordHash,
          state.adminCredential.passwordSalt,
        );
      } else if (envAdminPass && envAdminPass.length > 0) {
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
      setSessionCookie(req, res, token);
      res.json({
        token,
        user: store.getAdminPublicUser(),
        notifications: [],
      });
      return;
    }

    const user = state.users.find(
      (u) =>
        u.email.toLowerCase() === rawIdentifier ||
        (u.username && u.username.toLowerCase() === rawIdentifier),
    );
    if (!user || !user.passwordHash) {
      res.status(401).json({
        error: "Email/username atau kata sandi salah.",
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

    const provider =
      user.role === "provider"
        ? state.providers.find((p) => p.userId === user.id)
        : undefined;

    const token = store.createSession(user.id, user.role);
    setSessionCookie(req, res, token);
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
    const now = new Date().toISOString();
    state.adminCredential = {
      username: cleanUsername,
      email: cleanEmail,
      passwordHash: hash,
      passwordSalt: salt,
      claimedAt: now,
    };
    state.adminProfile = {
      username: cleanUsername,
      name: cleanName,
      email: cleanEmail,
      phone: "-",
      address: "Kantor Pusat HomeExa",
      createdAt: now,
    };
    store.save();

    const token = store.createSession("admin-root", "admin");
    setSessionCookie(req, res, token);
    res.status(201).json({
      token,
      user: store.getAdminPublicUser(),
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
    setSessionCookie(req, res, token);
    const notifications = state.notifications.filter((n) => n.userId === user.id);

    res.json({
      token,
      user: store.toPublicUser(user),
      provider,
      notifications,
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
    const provider =
      ctx.user.role === "provider"
        ? state.providers.find((p) => p.userId === ctx.user.id)
        : undefined;
    const notifications = state.notifications.filter((n) => n.userId === ctx.user.id);
    res.json({ token: ctx.session.token, user: ctx.user, provider, notifications });
  });

  // Update logged-in user's account profile (name, avatarUrl, phone, address, and email with 1x24h cooldown)
  app.put("/api/account/profile", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx) {
      res.status(401).json({ error: "Silakan masuk terlebih dahulu untuk memperbarui akun." });
      return;
    }

    const { username, name, email, phone, address, avatarUrl } = req.body ?? {};
    const cleanUsername =
      typeof username === "string"
        ? username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "")
        : undefined;
    const cleanName = String(name ?? "").trim();
    const cleanEmail = String(email ?? "").trim().toLowerCase();
    const cleanPhone = String(phone ?? "").trim();
    const cleanAddress = String(address ?? "").trim();

    const validationErrors = validateProfileUpdateInput({
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      address: cleanAddress,
      role: ctx.user.role,
    });
    if (validationErrors.length > 0) {
      res.status(400).json({ error: validationErrors[0], errors: validationErrors });
      return;
    }

    if (avatarUrl !== undefined && typeof avatarUrl !== "string") {
      res.status(400).json({ error: "Format foto profil tidak valid." });
      return;
    }
    if (typeof avatarUrl === "string" && !isSafeAvatarUrl(avatarUrl)) {
      res.status(400).json({
        error: "Foto profil harus berupa file gambar PNG, JPG, WEBP, atau GIF maksimal 1,5 MB.",
      });
      return;
    }

    const state = store.getState();
    const currentEmail = ctx.user.email.toLowerCase();
    const isEmailChanging = cleanEmail !== currentEmail;

    if (cleanUsername) {
      const duplicateUsername = state.users.find(
        (u) => u.id !== ctx.user.id && u.username?.toLowerCase() === cleanUsername,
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
          nextAvailableAt: cooldown.nextAvailableAt,
        });
        return;
      }

      const duplicateUser = state.users.find(
        (u) => u.id !== ctx.user.id && u.email.toLowerCase() === cleanEmail,
      );
      const adminEmail = store.getAdminPublicUser().email.toLowerCase();
      const collidesWithAdmin = ctx.user.role !== "admin" && cleanEmail === adminEmail;
      if (duplicateUser || collidesWithAdmin) {
        res.status(409).json({ error: "Alamat email tersebut sudah digunakan oleh akun lain." });
        return;
      }
    }

    const now = new Date().toISOString();

    if (ctx.user.role === "admin") {
      const baseAdmin = store.getAdminPublicUser();
      state.adminProfile = {
        username: cleanUsername || baseAdmin.username,
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        address: cleanAddress,
        avatarUrl:
          typeof avatarUrl === "string"
            ? avatarUrl.trim() || undefined
            : baseAdmin.avatarUrl,
        emailUpdatedAt: isEmailChanging ? now : baseAdmin.emailUpdatedAt,
        createdAt: baseAdmin.createdAt,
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
    if (cleanUsername !== undefined) {
      user.username = cleanUsername || undefined;
    }
    user.phone = cleanPhone;
    user.address = cleanAddress;
    if (typeof avatarUrl === "string") {
      user.avatarUrl = avatarUrl.trim() || undefined;
    }
    if (isEmailChanging) {
      user.email = cleanEmail;
      user.emailUpdatedAt = now;
    }

    let provider: ProviderProfile | undefined;
    if (user.role === "provider") {
      provider = state.providers.find((p) => p.userId === user.id);
      if (provider) {
        provider.displayName = cleanName;
        if (typeof avatarUrl === "string") {
          provider.avatarUrl =
            avatarUrl.trim() || "/src/assets/images/provider_portrait_regina_1796803096807.jpg";
        }
        provider.updatedAt = now;
      }
    }

    store.save();
    res.json({ user: store.toPublicUser(user), provider });
  });

  // Forgot password Step 1: Request verification code for Customer, Provider, or Admin
  app.post("/api/auth/forgot-password/request", (req, res) => {
    const { identifier, email } = req.body ?? {};
    const normalizedIdentifier = String(identifier ?? email ?? "").trim().toLowerCase();
    if (!normalizedIdentifier) {
      res.status(400).json({ error: "Masukkan email atau username akun Anda." });
      return;
    }

    const state = store.getState();
    const adminUser = store.getAdminPublicUser();
    const matchesAdmin =
      normalizedIdentifier === adminUser.email.toLowerCase() ||
      (adminUser.username && normalizedIdentifier === adminUser.username.toLowerCase()) ||
      (!state.adminProfile?.email &&
        !state.adminCredential?.email &&
        (normalizedIdentifier === "admin@homeexa.id" || normalizedIdentifier === "admin"));

    let targetType: "user" | "admin" = "user";
    let userId = "";
    let role: "customer" | "provider" | "admin" = "customer";
    let resolvedEmail = normalizedIdentifier;

    if (matchesAdmin) {
      const envAdminPass = process.env.ADMIN_PASSCODE?.trim();
      if (!state.adminCredential && !(envAdminPass && envAdminPass.length > 0)) {
        res.status(403).json({
          error:
            "Akun Admin belum diklaim. Gunakan tab Setup Admin untuk membuat kata sandi Admin pertama kali.",
        });
        return;
      }
      targetType = "admin";
      userId = "admin-root";
      role = "admin";
      resolvedEmail = adminUser.email.toLowerCase();
    } else {
      const user = state.users.find(
        (u) =>
          u.email.toLowerCase() === normalizedIdentifier ||
          (u.username && u.username.toLowerCase() === normalizedIdentifier),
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

    const verificationCode = String(crypto.randomInt(100000, 1000000));
    const { hash, salt } = hashSecret(verificationCode);
    passwordResetChallenges.set(resolvedEmail, {
      targetType,
      userId,
      role,
      email: resolvedEmail,
      codeHash: hash,
      codeSalt: salt,
      expiresAt: Date.now() + 10 * 60 * 1000,
      attempts: 0,
    });

    res.json({
      ok: true,
      role,
      email: resolvedEmail,
      maskedEmail: maskEmailAddress(resolvedEmail),
      previewCode: verificationCode,
      expiresInMinutes: 10,
    });
  });

  // Forgot password Step 2: Verify code & update password for Customer, Provider, or Admin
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
        error: "Permintaan reset password tidak ditemukan. Silakan minta kode verifikasi baru.",
      });
      return;
    }
    if (Date.now() > challenge.expiresAt) {
      passwordResetChallenges.delete(normalizedEmail);
      res.status(400).json({
        error: "Kode verifikasi telah kedaluwarsa. Silakan minta kode baru.",
      });
      return;
    }
    if (!verifySecret(cleanCode, challenge.codeHash, challenge.codeSalt)) {
      challenge.attempts += 1;
      if (challenge.attempts >= 5) {
        passwordResetChallenges.delete(normalizedEmail);
        res.status(429).json({
          error: "Terlalu banyak percobaan salah. Silakan minta kode verifikasi baru.",
        });
        return;
      }
      res.status(400).json({ error: "Kode verifikasi 6 digit tidak sesuai." });
      return;
    }

    const state = store.getState();
    const { hash, salt } = hashSecret(cleanPassword);
    const now = new Date().toISOString();

    if (challenge.targetType === "admin") {
      const adminUser = store.getAdminPublicUser();
      state.adminCredential = {
        email: adminUser.email,
        passwordHash: hash,
        passwordSalt: salt,
        claimedAt: state.adminCredential?.claimedAt ?? now,
        passwordUpdatedViaReset: true,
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
      message: "Password berhasil diubah. Silakan masuk menggunakan password baru Anda.",
    });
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
    const safeRevisionPreview = sanitizeDocumentPreview(documentPreview);
    if (safeRevisionPreview) {
      provider.documentPreview = safeRevisionPreview;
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
      locationCoords,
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
    const safeCoords = sanitizeLocationCoords(locationCoords);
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
      ...(safeCoords ? { locationCoords: safeCoords } : {}),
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

  // Flowchart 2: Customer submits rating, review description, & optional photo after completion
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
    if (order.ratingGiven) {
      res.status(400).json({ error: "Pesanan ini sudah pernah diberi penilaian." });
      return;
    }

    let safePhotoUrl: string | undefined;
    if (typeof photoUrl === "string" && photoUrl.trim().length > 0) {
      safePhotoUrl = sanitizeImageDataUrl(photoUrl);
      if (!safePhotoUrl) {
        res.status(400).json({
          error: "Format foto dokumentasi ulasan tidak valid (gunakan PNG/JPG/WEBP/GIF maks. 1,5 MB).",
        });
        return;
      }
    }

    order.ratingGiven = numRating;
    order.reviewComment = String(comment || "Layanan sangat memuaskan.").trim();
    if (safePhotoUrl) {
      order.reviewPhotoUrl = safePhotoUrl;
    }
    order.updatedAt = new Date().toISOString();

    const provider = state.providers.find((p) => p.id === order.providerId);
    if (provider) {
      const prevCount = Math.max(0, provider.reviewCount);
      const totalScore = provider.rating * prevCount + numRating;
      provider.reviewCount = prevCount + 1;
      provider.rating = Number((totalScore / provider.reviewCount).toFixed(1));
      provider.updatedAt = new Date().toISOString();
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
      (s) => s.providerId === provider.id || (!s.providerId && s.categoryId === provider.categoryId),
    );
    const notifications = state.notifications.filter((n) => n.userId === ctx.user.id);
    const chatCount = (state.providerChats ?? []).filter(
      (m) => m.providerId === provider.id,
    ).length;

    res.json({
      provider,
      orders,
      services,
      categories: state.categories.filter((c) => c.active),
      notifications,
      chatCount,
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
    const prevArea = provider.serviceArea;
    if (displayName) provider.displayName = String(displayName).trim();
    if (specialty) provider.specialty = String(specialty).trim();
    if (experienceYears !== undefined) provider.experienceYears = Math.max(0, Number(experienceYears));
    if (hourlyRate !== undefined) provider.hourlyRate = Math.max(25000, Number(hourlyRate));
    if (serviceArea) provider.serviceArea = String(serviceArea).trim();
    if (bio) provider.bio = String(bio).trim();
    if (typeof available === "boolean") provider.available = available;
    provider.updatedAt = new Date().toISOString();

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

    const { name, categoryId, price, unit, durationHours, description, location, image } =
      req.body ?? {};
    if (!name || !price || !description) {
      res.status(400).json({ error: "Nama layanan, tarif, dan deskripsi wajib diisi." });
      return;
    }

    const fallbackImageMap: Record<string, string> = {
      "home-cleaning": "/assets/aistudio/Gambar_1_090f4dfa.jpeg",
      "ac-maintenance": "/assets/aistudio/gambar_2_8c3bc53d.jpeg",
      "balcony-garden": "/assets/aistudio/gambar_6_ed9639c9.jpeg",
      "ironing-laundry": "/assets/aistudio/gambar_3_e825938a.jpeg",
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

    const service: MarketplaceService = {
      id: `srv-${crypto.randomUUID().slice(0, 8)}`,
      categoryId: chosenCat,
      providerId: provider.id,
      location: resolvedLocation,
      name: String(name).trim(),
      price: Math.max(25000, Number(price)),
      unit: String(unit || "jam"),
      durationHours: Math.max(1, Number(durationHours) || 2),
      rating: provider.rating || 5.0,
      reviewCount: 0,
      description: String(description).trim(),
      image: customImage ?? fallbackImageMap[chosenCat] ?? "/assets/aistudio/Gambar_1_090f4dfa.jpeg",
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
    const { active, price, name, description, categoryId, location, unit, durationHours } =
      req.body ?? {};
    if (typeof active === "boolean") service.active = active;
    if (price !== undefined) service.price = Math.max(25000, Number(price));
    if (name) service.name = String(name).trim();
    if (description) service.description = String(description).trim();
    if (categoryId) service.categoryId = String(categoryId);
    if (location !== undefined && String(location).trim()) {
      service.location = String(location).trim();
    }
    if (unit) service.unit = String(unit).trim();
    if (durationHours !== undefined) service.durationHours = Math.max(1, Number(durationHours));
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

  // Flowchart 4: Provider accepts, rejects, starts work, or completes an order with proof photo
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

    const { nextStatus, rejectionReason, completionProofUrl, completionNote } = req.body ?? {};
    const targetStatus = nextStatus as OrderStatus;
    if (!canTransitionOrderStatus(order.status, targetStatus)) {
      res.status(400).json({
        error: `Perubahan status dari ${order.status} ke ${targetStatus} tidak valid.`,
      });
      return;
    }

    let safeCompletionProof: string | undefined;
    if (targetStatus === "completed") {
      safeCompletionProof = sanitizeImageDataUrl(completionProofUrl);
      if (!safeCompletionProof) {
        res.status(400).json({
          error:
            "Mohon unggah foto bukti dokumentasi hasil pekerjaan (PNG/JPG/WEBP maks. 1,5 MB) sebelum menyelesaikan layanan.",
        });
        return;
      }
    }

    const now = new Date().toISOString();
    order.status = targetStatus;
    order.updatedAt = now;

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
        "Pesanan Diterima Provider",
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
      order.completionProofUrl = safeCompletionProof;
      order.completionNote =
        String(completionNote ?? "").trim() ||
        `Pengerjaan ${order.serviceName} oleh ${provider.displayName} telah selesai.`;
      order.completedAt = now;

      const catName =
        state.categories.find((c) => c.id === order.categoryId)?.name ?? "Dokumentasi Layanan";
      if (!Array.isArray(state.galleryItems)) {
        state.galleryItems = [];
      }
      state.galleryItems.unshift({
        id: `gal-doc-${order.id}-${Date.now()}`,
        title: `${order.serviceName} · ${provider.displayName}`,
        category: catName,
        categoryId: order.categoryId,
        caption: order.completionNote,
        image: safeCompletionProof!,
        providerName: provider.displayName,
        serviceName: order.serviceName,
        createdAt: now,
        isWorkDocumentation: true,
      });

      store.addNotification(
        order.customerId,
        "Layanan Selesai",
        `Pesanan ${order.id} telah selesai beserta dokumentasi hasil kerja. Silakan berikan penilaian untuk ${provider.displayName}.`,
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

    const providerChatCounts: Record<string, number> = {};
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
      providerChatCounts,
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

  // Private Admin <-> Provider Chat (for provider onboarding & service submission discussions)
  app.get("/api/provider-chats/:providerId", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx || (ctx.user.role !== "admin" && ctx.user.role !== "provider")) {
      res.status(403).json({
        error: "Pesan pribadi hanya dapat diakses oleh Admin dan Penyedia Jasa terkait.",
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

    const messages = (state.providerChats ?? [])
      .filter((m) => m.providerId === provider.id)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

    res.json({
      provider: {
        id: provider.id,
        displayName: provider.displayName,
        specialty: provider.specialty,
        verificationStatus: provider.verificationStatus,
        documentName: provider.documentName,
        hourlyRate: provider.hourlyRate,
        serviceArea: provider.serviceArea,
      },
      messages,
    });
  });

  app.post("/api/provider-chats/:providerId", (req, res) => {
    const ctx = getAuthenticatedContext(req);
    if (!ctx || (ctx.user.role !== "admin" && ctx.user.role !== "provider")) {
      res.status(403).json({
        error: "Pesan pribadi hanya dapat diakses oleh Admin dan Penyedia Jasa terkait.",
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
      id: `pchat-${crypto.randomUUID().slice(0, 8)}`,
      providerId: provider.id,
      senderRole: senderRole as "admin" | "provider",
      senderUserId: ctx.user.id,
      senderName: senderRole === "admin" ? ctx.user.name : provider.displayName,
      message: String(rawMessage).trim(),
      createdAt: new Date().toISOString(),
    };

    state.providerChats.push(entry);

    if (senderRole === "admin") {
      store.addNotification(
        provider.userId,
        "Pesan Baru dari Admin HomeExa",
        entry.message.slice(0, 120),
        "info",
      );
    }

    store.save();
    res.status(201).json({ message: entry });
  });

  // Google Maps Server-Side Reverse Geocoding Proxy (avoids browser CORS trap)
  app.get("/api/maps/reverse-geocode", async (req, res) => {
    const coords = sanitizeLocationCoords({
      lat: req.query.lat,
      lng: req.query.lng,
    });
    if (!coords) {
      res.status(400).json({ error: "Koordinat lokasi tidak valid." });
      return;
    }

    const mapsKey =
      process.env.VITE_GOOGLE_MAPS_API_KEY?.trim() ||
      process.env.GOOGLE_MAPS_API_KEY?.trim();

    if (!mapsKey) {
      res.status(503).json({
        error: "Layanan konversi alamat Google Maps belum dikonfigurasi.",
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
          "X-Goog-FieldMask":
            "results.placeId,results.formattedAddress,results.addressComponents,plusCode",
          "X-Goog-Maps-Solution-ID": "gmp_mcp_codeassist_v1_aistudio",
        },
      });

      const v4Body = (await v4Res.json().catch(() => null)) as {
        error?: { status?: string; message?: string };
        results?: unknown[];
      } | null;

      if (
        v4Res.status === 429 ||
        v4Body?.error?.status === "RESOURCE_EXHAUSTED"
      ) {
        res.status(429).json({
          error: "Kuota Google Maps Platform telah tercapai.",
          status: "RESOURCE_EXHAUSTED",
        });
        return;
      }

      if (v4Res.ok && v4Body) {
        const parsed = parseReverseGeocodePayload(v4Body);
        res.json({
          formattedAddress: parsed.formattedAddress,
          placeId: parsed.placeId,
          coords,
        });
        return;
      }

      // Fallback to standard Geocoding REST API if v4 endpoint is unavailable on this key
      const v3Url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
      v3Url.searchParams.set("latlng", `${coords.lat},${coords.lng}`);
      v3Url.searchParams.set("language", "id");
      v3Url.searchParams.set("key", mapsKey);

      const v3Res = await fetch(v3Url.toString());
      const v3Body = (await v3Res.json().catch(() => null)) as {
        status?: string;
        error_message?: string;
        results?: unknown[];
      } | null;

      if (
        v3Res.status === 429 ||
        v3Body?.status === "OVER_QUERY_LIMIT" ||
        v3Body?.status === "RESOURCE_EXHAUSTED"
      ) {
        res.status(429).json({
          error: "Kuota Google Maps Platform telah tercapai.",
          status: "RESOURCE_EXHAUSTED",
        });
        return;
      }

      if (!v3Res.ok || !v3Body) {
        res.status(502).json({
          error: "Gagal mengambil alamat dari Google Maps. Anda tetap dapat mengetik alamat secara manual.",
          coords,
        });
        return;
      }

      const parsedFallback = parseReverseGeocodePayload(v3Body);
      res.json({
        formattedAddress: parsedFallback.formattedAddress,
        placeId: parsedFallback.placeId,
        coords,
      });
    } catch {
      res.status(502).json({
        error: "Koneksi ke layanan Google Maps terputus. Silakan lengkapi alamat secara manual.",
        coords,
      });
    }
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

  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      const candidate = err as { type?: string; status?: number; statusCode?: number } | null;
      if (
        candidate?.type === "entity.too.large" ||
        candidate?.status === 413 ||
        candidate?.statusCode === 413
      ) {
        res.status(413).json({
          error:
            "Ukuran file atau data yang dikirim terlalu besar (maksimal 10 MB). Silakan unggah file yang lebih kecil.",
        });
        return;
      }
      if (
        candidate?.type === "entity.parse.failed" ||
        candidate?.status === 400 ||
        candidate?.statusCode === 400
      ) {
        res.status(400).json({ error: "Format permintaan JSON tidak valid." });
        return;
      }
      next(err);
    },
  );

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`${APP_CONFIG.brandName} server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
