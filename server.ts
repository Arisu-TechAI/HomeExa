import { GoogleGenAI } from "@google/genai";
import crypto from "crypto";
import "dotenv/config";
import express from "express";
import fs from "fs";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { APP_CONFIG } from "./appConfig.js";
import { hashSecret, verifySecret } from "./server/crypto.js";
import { db } from "./server/db.js";
import { getMediaFileById, saveDataUrlToMediaFile } from "./server/mediaStore.js";
import { repo } from "./server/repository.js";
import type {
  BookingOrder,
  MarketplaceService,
  OrderStatus,
  ProviderProfile,
  PublicUser,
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

function readCliArg(flag: string): string | undefined {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === flag && args[i + 1] && !args[i + 1].startsWith("--")) {
      return args[i + 1];
    }
    if (arg.startsWith(`${flag}=`)) {
      return arg.slice(flag.length + 1);
    }
  }
  return undefined;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cliPort = Number(readCliArg("--port"));
const PORT = Number.isFinite(cliPort) && cliPort > 0 ? cliPort : Number(process.env.PORT) || 3000;
const HOST = readCliArg("--host") || process.env.HOST || "0.0.0.0";
const IS_PRODUCTION = process.env.NODE_ENV === "production";
const SESSION_COOKIE_NAME = "homeexa_session";

function asyncHandler(
  fn: (req: express.Request, res: express.Response, next: express.NextFunction) => Promise<void>,
): express.RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function maskEmailAddress(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return email;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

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
    isHttps ? "SameSite=None; Secure; Partitioned" : "SameSite=Lax",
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
    isHttps ? "SameSite=None; Secure; Partitioned" : "SameSite=Lax",
  ];
  res.setHeader("Set-Cookie", attrs.join("; "));
}

async function getAuthenticatedContext(req: express.Request): Promise<{
  session: { token: string; userId: string; role: PublicUser["role"]; expiresAt: number };
  user: PublicUser;
} | null> {
  const token = extractBearerToken(req) || extractSessionCookie(req);
  const session = await repo.getSession(token);
  if (!session) return null;

  if (session.role === "admin") {
    return {
      session,
      user: await repo.getAdminPublicUser(),
    };
  }

  const user = await repo.findUserById(session.userId);
  if (!user) return null;
  return { session, user: repo.toPublicUser(user) };
}

function isTrustedCookieMutation(req: express.Request): boolean {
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

  // CSRF check for cookie-authenticated state-changing requests
  app.use("/api", (req, res, next) => {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
      if (!isTrustedCookieMutation(req)) {
        res.status(403).json({ error: "Permintaan lintas asal tidak diizinkan." });
        return;
      }
    }
    next();
  });

  // Health & persistence status endpoint
  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      brand: APP_CONFIG.brandName,
      database: db.getInfo(),
    });
  });

  // Compressed media file serving endpoint (public assets & access-controlled provider documents)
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
        if (!ctx || (ctx.user.role !== "admin" && ctx.user.id !== file.ownerUserId)) {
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
    }),
  );

  // Public bootstrap data for marketplace discovery
  app.get(
    "/api/bootstrap",
    asyncHandler(async (_req, res) => {
      const [categories, allServices, allProviders, orders, galleryItems, adminCred] =
        await Promise.all([
          repo.listCategories(true),
          repo.listServices(),
          repo.listProviders(),
          repo.listOrders(),
          repo.listGalleryItems(),
          repo.getAdminCredential(),
        ]);

      const activeProviders = allProviders.filter(
        (p) => p.verificationStatus === "approved",
      );
      const providerAreaById = new Map(allProviders.map((p) => [p.id, p.serviceArea]));
      const servicesWithLocation = allServices
        .filter((s) => s.active)
        .map((s) => ({
          ...s,
          location:
            s.location ||
            (s.providerId ? providerAreaById.get(s.providerId) : undefined) ||
            "Jabodetabek",
        }));

      const completedReviews = orders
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
        categories,
        services: servicesWithLocation,
        providers: activeProviders,
        reviews: completedReviews,
        galleryItems:
          galleryItems.length > 0
            ? galleryItems
            : APP_CONFIG.gallery.map((g) => ({ ...g, isWorkDocumentation: false })),
        authConfig: {
          hasEnvAdminPasscode: Boolean(
            process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0,
          ),
          adminClaimed: Boolean(adminCred),
        },
      });
    }),
  );

  // Flowchart 1 & 3: Registration (Customer or Provider with Document Upload)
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

      if (await repo.isEmailTaken(normalizedEmail)) {
        res.status(409).json({
          error: "Email sudah terdaftar. Silakan masuk melalui halaman Login.",
        });
        return;
      }
      if (cleanUsername && (await repo.isUsernameTaken(cleanUsername))) {
        res.status(409).json({ error: "Username sudah digunakan akun lain." });
        return;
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
      await repo.createUser(newUser);

      let providerProfile: ProviderProfile | undefined;
      if (role === "provider") {
        const safePreview = sanitizeDocumentPreview(documentPreview);
        let storedDocumentUrl = safePreview;
        if (safePreview && safePreview.startsWith("data:")) {
          const savedFile = await saveDataUrlToMediaFile({
            dataUrl: safePreview,
            ownerUserId: userId,
            purpose: "provider_document",
            accessScope: "restricted",
            originalName: String(documentName).trim(),
          });
          if (savedFile) {
            storedDocumentUrl = savedFile.url;
          }
        }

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
          documentPreview: storedDocumentUrl,
          updatedAt: now,
        };
        await repo.createProvider(providerProfile);
        await repo.addNotification(
          userId,
          "Pendaftaran Terkirim",
          "Dokumen dan profil Anda sedang menunggu pemeriksaan Admin HomeExa.",
          "info",
        );
      }

      await repo.recordActivity({
        actorUserId: userId,
        actorRole: role,
        actorName: newUser.name,
        action: "AUTH_REGISTER",
        entityType: role === "provider" ? "provider" : "user",
        entityId: providerProfile?.id ?? userId,
        summary:
          role === "provider"
            ? `${newUser.name} mendaftar sebagai Penyedia Jasa (${providerProfile?.specialty}) dengan dokumen ${providerProfile?.documentName}.`
            : `${newUser.name} mendaftar sebagai Customer baru.`,
        metadata: { email: normalizedEmail, role },
      });

      const token = await repo.createSession(userId, role);
      setSessionCookie(req, res, token);
      const notifications = await repo.listNotificationsByUser(userId);

      res.status(201).json({
        token,
        user: repo.toPublicUser(newUser),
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
    }),
  );

  // Flowchart 1: Login (Customer / Provider / Admin)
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
        repo.getAdminProfile(),
      ]);

      const isAdminMatch =
        rawIdentifier === adminPublicUser.email.toLowerCase() ||
        (adminPublicUser.username && rawIdentifier === adminPublicUser.username.toLowerCase()) ||
        (!adminProfile?.email &&
          !adminCred?.email &&
          (rawIdentifier === "admin@homeexa.id" || rawIdentifier === "admin"));

      if (isAdminMatch) {
        let adminAuthenticated = false;
        if (adminCred?.passwordUpdatedViaReset) {
          adminAuthenticated = verifySecret(
            String(password),
            adminCred.passwordHash,
            adminCred.passwordSalt,
          );
        } else if (envAdminPass && envAdminPass.length > 0) {
          const a = Buffer.from(String(password));
          const b = Buffer.from(envAdminPass);
          adminAuthenticated = a.length === b.length && crypto.timingSafeEqual(a, b);
        } else if (adminCred) {
          adminAuthenticated = verifySecret(
            String(password),
            adminCred.passwordHash,
            adminCred.passwordSalt,
          );
        } else {
          res.status(403).json({
            error:
              "Akun Admin belum diklaim. Gunakan tab Setup Admin untuk mengatur kata sandi Admin pertama kali.",
          });
          return;
        }

        if (!adminAuthenticated) {
          res.status(401).json({ error: "Kredensial Admin tidak sesuai." });
          return;
        }

        const token = await repo.createSession("admin-root", "admin");
        setSessionCookie(req, res, token);
        await repo.recordActivity({
          actorUserId: "admin-root",
          actorRole: "admin",
          actorName: adminPublicUser.name,
          action: "AUTH_LOGIN",
          entityType: "session",
          entityId: "admin-root",
          summary: `${adminPublicUser.name} masuk ke Dashboard Admin.`,
        });

        res.json({
          token,
          user: adminPublicUser,
          notifications: [],
        });
        return;
      }

      const user = await repo.findUserByIdentifier(rawIdentifier);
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
          ? (await repo.findProviderByUserId(user.id)) ?? undefined
          : undefined;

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
        summary: `${user.name} (${user.role}) masuk ke akun.`,
      });

      res.json({
        token,
        user: repo.toPublicUser(user),
        provider,
        notifications,
      });
    }),
  );

  // First-run Admin setup/claim
  app.post(
    "/api/auth/admin-claim",
    asyncHandler(async (req, res) => {
      const envAdminPass = process.env.ADMIN_PASSCODE?.trim();
      if (envAdminPass && envAdminPass.length > 0) {
        res.status(403).json({
          error:
            "ADMIN_PASSCODE sudah dikonfigurasi di server. Silakan login menggunakan passcode tersebut.",
        });
        return;
      }
      const existingCred = await repo.getAdminCredential();
      if (existingCred) {
        res.status(409).json({
          error:
            "Akun Admin sudah diklaim sebelumnya. Silakan login dengan kata sandi Admin Anda.",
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
      await repo.upsertAdminCredential({
        username: cleanUsername,
        email: cleanEmail,
        passwordHash: hash,
        passwordSalt: salt,
        claimedAt: now,
      });
      await repo.upsertAdminProfile({
        username: cleanUsername,
        name: cleanName,
        email: cleanEmail,
        phone: "-",
        address: "Kantor Pusat HomeExa",
        createdAt: now,
      });

      await repo.recordActivity({
        actorUserId: "admin-root",
        actorRole: "admin",
        actorName: cleanName,
        action: "ADMIN_CLAIM",
        entityType: "admin",
        entityId: "admin-root",
        summary: `Akun Admin pertama kali diklaim oleh ${cleanName} (${cleanEmail}).`,
      });

      const token = await repo.createSession("admin-root", "admin");
      setSessionCookie(req, res, token);
      res.status(201).json({
        token,
        user: await repo.getAdminPublicUser(),
        notifications: [],
      });
    }),
  );

  // Preview quick-session for non-admin Customer / Provider personas
  app.post(
    "/api/auth/demo-session",
    asyncHandler(async (req, res) => {
      const { userId } = req.body ?? {};
      const user = await repo.findUserById(String(userId ?? ""));
      if (!user || (user.role !== "customer" && user.role !== "provider")) {
        res.status(404).json({ error: "Akun pratinjau tidak ditemukan." });
        return;
      }
      if (user.role === "customer" && user.customerStatus === "suspended") {
        res.status(403).json({ error: "Akun Customer sedang dinonaktifkan oleh Admin." });
        return;
      }
      const provider =
        user.role === "provider"
          ? (await repo.findProviderByUserId(user.id)) ?? undefined
          : undefined;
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
        summary: `${user.name} (${user.role}) memulai sesi pratinjau.`,
      });

      res.json({
        token,
        user: repo.toPublicUser(user),
        provider,
        notifications,
      });
    }),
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
          summary: `${ctx.user.name} keluar dari sesi.`,
        });
      }
      res.json({ ok: true });
    }),
  );

  app.get(
    "/api/auth/me",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx) {
        res.status(401).json({ error: "Sesi tidak valid atau telah berakhir." });
        return;
      }
      const provider =
        ctx.user.role === "provider"
          ? (await repo.findProviderByUserId(ctx.user.id)) ?? undefined
          : undefined;
      const notifications = await repo.listNotificationsByUser(ctx.user.id);
      res.json({ token: ctx.session.token, user: ctx.user, provider, notifications });
    }),
  );

  // Update logged-in user's account profile
  app.put(
    "/api/account/profile",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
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

      const currentEmail = ctx.user.email.toLowerCase();
      const isEmailChanging = cleanEmail !== currentEmail;

      if (cleanUsername && (await repo.isUsernameTaken(cleanUsername, ctx.user.id))) {
        res.status(409).json({ error: "Username tersebut sudah digunakan oleh akun lain." });
        return;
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

        const adminEmail = (await repo.getAdminPublicUser()).email.toLowerCase();
        const emailExists = await repo.isEmailTaken(cleanEmail, ctx.user.id);
        const collidesWithAdmin = ctx.user.role !== "admin" && cleanEmail === adminEmail;
        if (emailExists || collidesWithAdmin) {
          res.status(409).json({ error: "Alamat email tersebut sudah digunakan oleh akun lain." });
          return;
        }
      }

      // Compress and store uploaded avatar in media_files if provided as data URL
      let resolvedAvatarUrl: string | undefined;
      if (typeof avatarUrl === "string") {
        const trimmedAvatar = avatarUrl.trim();
        if (trimmedAvatar.startsWith("data:")) {
          const savedAvatar = await saveDataUrlToMediaFile({
            dataUrl: trimmedAvatar,
            ownerUserId: ctx.user.id,
            purpose: "avatar",
            accessScope: "public",
            originalName: `avatar-${ctx.user.id}`,
          });
          resolvedAvatarUrl = savedAvatar?.url ?? trimmedAvatar;
        } else {
          resolvedAvatarUrl = trimmedAvatar || undefined;
        }
      }

      const now = new Date().toISOString();

      if (ctx.user.role === "admin") {
        const baseAdmin = await repo.getAdminPublicUser();
        const existingCred = await repo.getAdminCredential();
        await repo.upsertAdminProfile({
          username: cleanUsername || baseAdmin.username,
          name: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          address: cleanAddress,
          avatarUrl:
            typeof avatarUrl === "string" ? resolvedAvatarUrl : baseAdmin.avatarUrl,
          emailUpdatedAt: isEmailChanging ? now : baseAdmin.emailUpdatedAt,
          createdAt: baseAdmin.createdAt,
        });
        if (existingCred && (isEmailChanging || cleanUsername)) {
          await repo.upsertAdminCredential({
            ...existingCred,
            email: isEmailChanging ? cleanEmail : existingCred.email,
            username: cleanUsername || existingCred.username,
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
          metadata: { emailChanged: isEmailChanging, uploadedAvatar: Boolean(resolvedAvatarUrl?.startsWith("/api/files/")) },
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
      if (cleanUsername !== undefined) {
        user.username = cleanUsername || undefined;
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

      let provider: ProviderProfile | undefined;
      if (user.role === "provider") {
        const foundProv = await repo.findProviderByUserId(user.id);
        if (foundProv) {
          foundProv.displayName = cleanName;
          if (typeof avatarUrl === "string") {
            foundProv.avatarUrl =
              resolvedAvatarUrl || "/src/assets/images/provider_portrait_regina_1796803096807.jpg";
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
        metadata: { emailChanged: isEmailChanging },
      });

      res.json({ user: repo.toPublicUser(user), provider });
    }),
  );

  // Forgot password Step 1 (persisted in database)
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
        repo.getAdminProfile(),
      ]);

      const matchesAdmin =
        normalizedIdentifier === adminUser.email.toLowerCase() ||
        (adminUser.username && normalizedIdentifier === adminUser.username.toLowerCase()) ||
        (!adminProfile?.email &&
          !adminCred?.email &&
          (normalizedIdentifier === "admin@homeexa.id" || normalizedIdentifier === "admin"));

      let targetType: "user" | "admin" = "user";
      let userId = "";
      let role: "customer" | "provider" | "admin" = "customer";
      let resolvedEmail = normalizedIdentifier;
      let actorName = "Pengguna";

      if (matchesAdmin) {
        const envAdminPass = process.env.ADMIN_PASSCODE?.trim();
        if (!adminCred && !(envAdminPass && envAdminPass.length > 0)) {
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
        actorName = adminUser.name;
      } else {
        const user = await repo.findUserByIdentifier(normalizedIdentifier);
        if (!user) {
          res
            .status(404)
            .json({ error: "Email atau username akun tidak ditemukan di sistem HomeExa." });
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

      const verificationCode = String(crypto.randomInt(100000, 1000000));
      const { hash, salt } = hashSecret(verificationCode);
      await repo.savePasswordResetChallenge({
        email: resolvedEmail,
        targetType,
        userId,
        role,
        codeHash: hash,
        codeSalt: salt,
        expiresAt: Date.now() + 10 * 60 * 1000,
        attempts: 0,
        createdAt: new Date().toISOString(),
      });

      await repo.recordActivity({
        actorUserId: userId,
        actorRole: role,
        actorName,
        action: "PASSWORD_RESET_REQUEST",
        entityType: targetType,
        entityId: userId,
        summary: `Permintaan kode reset kata sandi untuk ${maskEmailAddress(resolvedEmail)}.`,
      });

      res.json({
        ok: true,
        role,
        email: resolvedEmail,
        maskedEmail: maskEmailAddress(resolvedEmail),
        previewCode: verificationCode,
        expiresInMinutes: 10,
      });
    }),
  );

  // Forgot password Step 2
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
          error:
            "Permintaan reset password tidak ditemukan. Silakan minta kode verifikasi baru.",
        });
        return;
      }
      if (Date.now() > challenge.expiresAt) {
        await repo.deletePasswordResetChallenge(normalizedEmail);
        res.status(400).json({
          error: "Kode verifikasi telah kedaluwarsa. Silakan minta kode baru.",
        });
        return;
      }
      if (!verifySecret(cleanCode, challenge.codeHash, challenge.codeSalt)) {
        const attempts = await repo.incrementPasswordResetAttempts(normalizedEmail);
        if (attempts >= 5) {
          await repo.deletePasswordResetChallenge(normalizedEmail);
          res.status(429).json({
            error: "Terlalu banyak percobaan salah. Silakan minta kode verifikasi baru.",
          });
          return;
        }
        res.status(400).json({ error: "Kode verifikasi 6 digit tidak sesuai." });
        return;
      }

      const { hash, salt } = hashSecret(cleanPassword);
      const now = new Date().toISOString();
      let actorName = "Pengguna";

      if (challenge.targetType === "admin") {
        const [adminUser, existingCred] = await Promise.all([
          repo.getAdminPublicUser(),
          repo.getAdminCredential(),
        ]);
        actorName = adminUser.name;
        await repo.upsertAdminCredential({
          username: existingCred?.username ?? adminUser.username,
          email: adminUser.email,
          passwordHash: hash,
          passwordSalt: salt,
          claimedAt: existingCred?.claimedAt ?? now,
          passwordUpdatedViaReset: true,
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
        summary: `Kata sandi akun ${actorName} berhasil diperbarui melalui verifikasi reset.`,
      });

      res.json({
        ok: true,
        role: challenge.role,
        email: challenge.email,
        message: "Password berhasil diubah. Silakan masuk menggunakan password baru Anda.",
      });
    }),
  );

  // Mark notifications read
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
    }),
  );

  // Flowchart 1 (D) & Flowchart 3 (B): Rejected Provider revises data & resubmits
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
        documentPreview,
      } = req.body ?? {};

      if (!specialty || !categoryId || !documentName) {
        res
          .status(400)
          .json({ error: "Keahlian, kategori, dan dokumen pendukung wajib dilengkapi." });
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
            originalName: provider.documentName,
          });
          provider.documentPreview = savedFile?.url ?? safeRevisionPreview;
        } else {
          provider.documentPreview = safeRevisionPreview;
        }
      }
      provider.verificationStatus = "pending_verification";
      provider.rejectionReason = undefined;
      provider.updatedAt = new Date().toISOString();

      await repo.updateProvider(provider);
      await repo.addNotification(
        ctx.user.id,
        "Perbaikan Data Terkirim",
        "Dokumen terbaru Anda telah dikirim ulang ke Admin untuk diverifikasi.",
        "info",
      );
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "provider",
        actorName: provider.displayName,
        action: "PROVIDER_RESUBMIT",
        entityType: "provider",
        entityId: provider.id,
        summary: `${provider.displayName} mengirim ulang data & dokumen (${provider.documentName}) untuk verifikasi Admin.`,
      });

      res.json({ provider });
    }),
  );

  // Flowchart 2: Customer Booking Creation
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
        paymentMethod,
      } = req.body ?? {};

      const service = await repo.findServiceById(String(serviceId ?? ""));
      if (!service || !service.active) {
        res.status(404).json({ error: "Layanan tidak ditemukan atau tidak aktif." });
        return;
      }

      const allProviders = await repo.listProviders();
      const approvedProviders = allProviders.filter(
        (p) => p.verificationStatus === "approved" && p.available,
      );
      let chosenProvider = approvedProviders.find((p) => p.id === providerId);
      if (!chosenProvider && providerId === "anyone") {
        chosenProvider =
          approvedProviders.find((p) => p.categoryId === service.categoryId) ??
          approvedProviders[0];
      }
      if (!chosenProvider) {
        res.status(400).json({
          error: "Penyedia jasa yang dipilih belum tersedia atau belum terverifikasi.",
        });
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

      await repo.createOrder(order);
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "customer",
        actorName: ctx.user.name,
        action: "BOOKING_CREATE",
        entityType: "order",
        entityId: order.id,
        summary: `${ctx.user.name} membuat pesanan ${order.id} (${order.serviceName}) dengan penyedia ${chosenProvider.displayName}.`,
        metadata: { totalAmount: order.totalAmount, bookingDate: order.bookingDate },
      });

      res.status(201).json({ order });
    }),
  );

  // Flowchart 2: Customer Payment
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
        order.updatedAt = new Date().toISOString();
        await repo.updateOrder(order);
        await repo.recordActivity({
          actorUserId: ctx.user.id,
          actorRole: "customer",
          actorName: ctx.user.name,
          action: "BOOKING_PAYMENT_FAILED",
          entityType: "order",
          entityId: order.id,
          summary: `Pembayaran pesanan ${order.id} (${order.paymentMethod}) gagal diproses.`,
        });
        res.status(402).json({
          error: "Pembayaran gagal diproses oleh kanal pembayaran. Silakan ulangi pembayaran.",
          order,
        });
        return;
      }

      order.status = "waiting_provider";
      order.updatedAt = new Date().toISOString();
      await repo.updateOrder(order);

      const provider = await repo.findProviderById(order.providerId);
      if (provider) {
        await repo.addNotification(
          provider.userId,
          "Pesanan Baru Masuk",
          `${order.customerName} memesan ${order.serviceName} (${order.bookingDate}, ${order.timeSlot}).`,
          "info",
        );
      }
      await repo.addNotification(
        ctx.user.id,
        "Pembayaran Berhasil",
        `Pesanan ${order.id} telah dibuat dan diteruskan ke ${order.providerName}.`,
        "success",
      );

      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "customer",
        actorName: ctx.user.name,
        action: "BOOKING_PAID",
        entityType: "order",
        entityId: order.id,
        summary: `${ctx.user.name} menyelesaikan pembayaran Rp ${order.totalAmount.toLocaleString("id-ID")} untuk pesanan ${order.id}.`,
        metadata: { paymentMethod: order.paymentMethod, totalAmount: order.totalAmount },
      });

      res.json({ order });
    }),
  );

  // Flowchart 2: Customer views their own bookings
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
    }),
  );

  // Flowchart 2: Customer reassigns another provider when rejected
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
      order.rejectionReason = undefined;
      order.updatedAt = new Date().toISOString();
      await repo.updateOrder(order);

      await repo.addNotification(
        nextProvider.userId,
        "Pesanan Pengalihan Masuk",
        `${order.customerName} memilih Anda untuk ${order.serviceName} pada ${order.bookingDate}.`,
        "info",
      );

      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "customer",
        actorName: ctx.user.name,
        action: "BOOKING_REASSIGN",
        entityType: "order",
        entityId: order.id,
        summary: `${ctx.user.name} mengalihkan pesanan ${order.id} ke penyedia ${nextProvider.displayName}.`,
      });

      res.json({ order });
    }),
  );

  // Flowchart 2: Customer cancels order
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
      order.updatedAt = new Date().toISOString();
      await repo.updateOrder(order);

      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "customer",
        actorName: ctx.user.name,
        action: "BOOKING_CANCEL",
        entityType: "order",
        entityId: order.id,
        summary: `${ctx.user.name} membatalkan pesanan ${order.id}.`,
      });

      res.json({ order });
    }),
  );

  // Flowchart 2: Customer submits rating, review description, & optional photo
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

      let safePhotoUrl: string | undefined;
      if (typeof photoUrl === "string" && photoUrl.trim().length > 0) {
        const sanitized = sanitizeImageDataUrl(photoUrl);
        if (!sanitized) {
          res.status(400).json({
            error:
              "Format foto dokumentasi ulasan tidak valid (gunakan PNG/JPG/WEBP/GIF maks. 1,5 MB).",
          });
          return;
        }
        const saved = await saveDataUrlToMediaFile({
          dataUrl: sanitized,
          ownerUserId: ctx.user.id,
          purpose: "review_photo",
          accessScope: "public",
          originalName: `review-${order.id}.jpg`,
        });
        safePhotoUrl = saved?.url ?? sanitized;
      }

      order.ratingGiven = numRating;
      order.reviewComment = String(comment || "Layanan sangat memuaskan.").trim();
      if (safePhotoUrl) {
        order.reviewPhotoUrl = safePhotoUrl;
      }
      order.updatedAt = new Date().toISOString();
      await repo.updateOrder(order);

      const provider = await repo.findProviderById(order.providerId);
      if (provider) {
        const prevCount = Math.max(0, provider.reviewCount);
        const totalScore = provider.rating * prevCount + numRating;
        provider.reviewCount = prevCount + 1;
        provider.rating = Number((totalScore / provider.reviewCount).toFixed(1));
        provider.updatedAt = new Date().toISOString();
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
        summary: `${ctx.user.name} memberi rating ${numRating}★ dan ulasan untuk ${order.serviceName}.`,
        metadata: { rating: numRating, hasPhoto: Boolean(safePhotoUrl) },
      });

      res.json({ order, provider, service });
    }),
  );

  // Flowchart 4: Provider Dashboard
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
        repo.countProviderChats(provider.id),
      ]);

      const services = allServices.filter(
        (s) =>
          s.providerId === provider.id ||
          (!s.providerId && s.categoryId === provider.categoryId),
      );

      res.json({
        provider,
        orders,
        services,
        categories,
        notifications,
        chatCount,
      });
    }),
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

      const { displayName, specialty, experienceYears, hourlyRate, serviceArea, bio, available } =
        req.body ?? {};
      const prevArea = provider.serviceArea;
      if (displayName) provider.displayName = String(displayName).trim();
      if (specialty) provider.specialty = String(specialty).trim();
      if (experienceYears !== undefined)
        provider.experienceYears = Math.max(0, Number(experienceYears));
      if (hourlyRate !== undefined) provider.hourlyRate = Math.max(25000, Number(hourlyRate));
      if (serviceArea) provider.serviceArea = String(serviceArea).trim();
      if (bio) provider.bio = String(bio).trim();
      if (typeof available === "boolean") provider.available = available;
      provider.updatedAt = new Date().toISOString();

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
        summary: `${provider.displayName} memperbarui profil layanan (${provider.serviceArea}).`,
      });

      res.json({ provider });
    }),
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
          error: "Akun penyedia jasa harus disetujui Admin sebelum menambah layanan.",
        });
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
      const cat = await repo.findCategoryById(chosenCat);
      if (!cat || !cat.active) {
        res.status(400).json({ error: "Kategori layanan yang dipilih tidak ditemukan." });
        return;
      }

      const customImage = sanitizeImageDataUrl(image);
      let resolvedImage =
        fallbackImageMap[chosenCat] ?? "/assets/aistudio/Gambar_1_090f4dfa.jpeg";
      if (customImage) {
        const savedImg = await saveDataUrlToMediaFile({
          dataUrl: customImage,
          ownerUserId: ctx.user.id,
          purpose: "service_image",
          accessScope: "public",
          originalName: `service-${String(name).trim().slice(0, 40)}.jpg`,
        });
        resolvedImage = savedImg?.url ?? customImage;
      }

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
        image: resolvedImage,
        active: true,
        addOns: [],
      };
      await repo.createService(service);
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "provider",
        actorName: provider.displayName,
        action: "SERVICE_CREATE",
        entityType: "service",
        entityId: service.id,
        summary: `${provider.displayName} menambahkan paket layanan baru "${service.name}".`,
      });

      res.status(201).json({ service });
    }),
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
        repo.findServiceById(req.params.id),
      ]);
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

      await repo.updateService(service);
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "provider",
        actorName: provider.displayName,
        action: "SERVICE_UPDATE",
        entityType: "service",
        entityId: service.id,
        summary: `${provider.displayName} memperbarui layanan "${service.name}" (status: ${service.active ? "Aktif" : "Nonaktif"}).`,
      });

      res.json({ service });
    }),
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
        repo.findServiceById(req.params.id),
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
        summary: `${provider.displayName} menghapus layanan "${service.name}".`,
      });
      res.json({ ok: true, id: req.params.id });
    }),
  );

  // Flowchart 4: Provider accepts, rejects, starts work, or completes an order with proof photo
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
      const targetStatus = nextStatus as OrderStatus;
      if (!canTransitionOrderStatus(order.status, targetStatus)) {
        res.status(400).json({
          error: `Perubahan status dari ${order.status} ke ${targetStatus} tidak valid.`,
        });
        return;
      }

      let storedProofUrl: string | undefined;
      if (targetStatus === "completed") {
        const safeCompletionProof = sanitizeImageDataUrl(completionProofUrl);
        if (!safeCompletionProof) {
          res.status(400).json({
            error:
              "Mohon unggah foto bukti dokumentasi hasil pekerjaan (PNG/JPG/WEBP maks. 1,5 MB) sebelum menyelesaikan layanan.",
          });
          return;
        }
        const savedProof = await saveDataUrlToMediaFile({
          dataUrl: safeCompletionProof,
          ownerUserId: ctx.user.id,
          purpose: "completion_proof",
          accessScope: "public",
          originalName: `proof-${order.id}.jpg`,
        });
        storedProofUrl = savedProof?.url ?? safeCompletionProof;
      }

      const now = new Date().toISOString();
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
          "warning",
        );
      } else if (targetStatus === "accepted") {
        await repo.updateOrder(order);
        await repo.addNotification(
          order.customerId,
          "Pesanan Diterima Provider",
          `${provider.displayName} telah menerima pesanan ${order.id} dan siap hadir sesuai jadwal.`,
          "success",
        );
      } else if (targetStatus === "in_progress") {
        await repo.updateOrder(order);
        await repo.addNotification(
          order.customerId,
          "Layanan Sedang Dikerjakan",
          `${provider.displayName} sedang mengerjakan pesanan ${order.id}.`,
          "info",
        );
      } else if (targetStatus === "completed") {
        order.completionProofUrl = storedProofUrl;
        order.completionNote =
          String(completionNote ?? "").trim() ||
          `Pengerjaan ${order.serviceName} oleh ${provider.displayName} telah selesai.`;
        order.completedAt = now;
        await repo.updateOrder(order);

        const cat = await repo.findCategoryById(order.categoryId);
        await repo.addGalleryItem({
          id: `gal-doc-${order.id}-${Date.now()}`,
          title: `${order.serviceName} · ${provider.displayName}`,
          category: cat?.name ?? "Dokumentasi Layanan",
          categoryId: order.categoryId,
          caption: order.completionNote,
          image: storedProofUrl!,
          providerName: provider.displayName,
          serviceName: order.serviceName,
          createdAt: now,
          isWorkDocumentation: true,
        });

        await repo.addNotification(
          order.customerId,
          "Layanan Selesai",
          `Pesanan ${order.id} telah selesai beserta dokumentasi hasil kerja. Silakan berikan penilaian untuk ${provider.displayName}.`,
          "success",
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
        metadata: { status: targetStatus, hasProof: Boolean(storedProofUrl) },
      });

      res.json({ order });
    }),
  );

  // Flowchart 5: Admin Console Overview
  app.get(
    "/api/admin/overview",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "admin") {
        res.status(403).json({ error: "Akses khusus Admin HomeExa." });
        return;
      }
      const [allUsers, providers, categories, services, orders, providerChatCounts, storage] =
        await Promise.all([
          repo.listUsers(),
          repo.listProviders(),
          repo.listCategories(false),
          repo.listServices(),
          repo.listOrders(),
          repo.getProviderChatCountsMap(),
          repo.getStorageSummary(),
        ]);

      const customers = allUsers
        .filter((u) => u.role === "customer")
        .map((u) => repo.toPublicUser(u));
      const report = computeAdminMetrics(orders, customers, providers, categories);

      res.json({
        customers,
        providers,
        categories,
        services,
        orders,
        report,
        providerChatCounts,
        storage,
      });
    }),
  );

  // Admin Activity Logs & Storage Health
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
          role: typeof req.query.role === "string" ? req.query.role : undefined,
          action: typeof req.query.action === "string" ? req.query.action : undefined,
          query: typeof req.query.q === "string" ? req.query.q : undefined,
          limit: typeof req.query.limit === "string" ? Number(req.query.limit) : 150,
        }),
        repo.getStorageSummary(),
      ]);
      res.json({ logs, storage });
    }),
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
        summary: `${ctx.user.name} mengubah status akun Customer ${customer.name} menjadi "${customerStatus}".`,
      });

      res.json({ customer: repo.toPublicUser(customer) });
    }),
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
      await repo.createCategory(category);
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "admin",
        actorName: ctx.user.name,
        action: "ADMIN_CATEGORY_CREATE",
        entityType: "category",
        entityId: category.id,
        summary: `${ctx.user.name} menambahkan kategori layanan "${category.name}".`,
      });
      res.status(201).json({ category });
    }),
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
        summary: `${ctx.user.name} memperbarui kategori "${category.name}" (${category.active ? "Aktif" : "Nonaktif"}).`,
      });

      res.json({ category });
    }),
  );

  // Flowchart 5 (V): Admin verifies provider documents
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
            error: "Harap isi alasan penolakan atau permintaan revisi (min. 5 karakter).",
          });
          return;
        }
        provider.verificationStatus = "rejected";
        provider.rejectionReason = reason;
        provider.updatedAt = new Date().toISOString();
        await repo.updateProvider(provider);
        await repo.addNotification(
          provider.userId,
          "Pendaftaran Ditolak / Perlu Revisi",
          `Admin meminta perbaikan data: ${reason}`,
          "error",
        );
      } else {
        provider.verificationStatus = "approved";
        provider.rejectionReason = undefined;
        provider.updatedAt = new Date().toISOString();
        await repo.updateProvider(provider);
        await repo.addNotification(
          provider.userId,
          "Akun Penyedia Jasa Disetujui",
          "Selamat! Dokumen Anda terverifikasi dan akun Anda telah aktif untuk menerima pesanan.",
          "success",
        );
      }

      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "admin",
        actorName: ctx.user.name,
        action: "ADMIN_PROVIDER_VERIFY",
        entityType: "provider",
        entityId: provider.id,
        summary:
          decision === "approved"
            ? `${ctx.user.name} menyetujui dan mengaktifkan akun mitra ${provider.displayName}.`
            : `${ctx.user.name} menolak verifikasi ${provider.displayName} (${provider.rejectionReason}).`,
        metadata: { decision },
      });

      res.json({ provider });
    }),
  );

  // Private Admin <-> Provider Chat
  app.get(
    "/api/provider-chats/:providerId",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || (ctx.user.role !== "admin" && ctx.user.role !== "provider")) {
        res.status(403).json({
          error: "Pesan pribadi hanya dapat diakses oleh Admin dan Penyedia Jasa terkait.",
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
          serviceArea: provider.serviceArea,
        },
        messages,
      });
    }),
  );

  app.post(
    "/api/provider-chats/:providerId",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || (ctx.user.role !== "admin" && ctx.user.role !== "provider")) {
        res.status(403).json({
          error: "Pesan pribadi hanya dapat diakses oleh Admin dan Penyedia Jasa terkait.",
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
        id: `pchat-${crypto.randomUUID().slice(0, 8)}`,
        providerId: provider.id,
        senderRole: senderRole as "admin" | "provider",
        senderUserId: ctx.user.id,
        senderName: senderRole === "admin" ? ctx.user.name : provider.displayName,
        message: String(rawMessage).trim(),
        createdAt: new Date().toISOString(),
      };

      await repo.addProviderChat(entry);

      if (senderRole === "admin") {
        await repo.addNotification(
          provider.userId,
          "Pesan Baru dari Admin HomeExa",
          entry.message.slice(0, 120),
          "info",
        );
      }

      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: senderRole,
        actorName: entry.senderName,
        action: "PROVIDER_CHAT_SEND",
        entityType: "provider_chat",
        entityId: provider.id,
        summary: `${entry.senderName} mengirim pesan ke chat verifikasi ${provider.displayName}.`,
      });

      res.status(201).json({ message: entry });
    }),
  );

  // Google Maps Server-Side Reverse Geocoding Proxy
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
          error:
            "Gagal mengambil alamat dari Google Maps. Anda tetap dapat mengetik alamat secara manual.",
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
  app.post(
    "/api/recommendation",
    asyncHandler(async (req, res) => {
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

      const allServices = await repo.listServices();
      const catalogSummary = allServices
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
          error:
            "Terjadi gangguan koneksi ke layanan Konsultan AI. Silakan coba kembali sebentar lagi.",
        });
      }
    }),
  );

  const httpServer = http.createServer(app);
  let viteServer: { middlewares: express.RequestHandler; close: () => Promise<void> } | null = null;

  // Frontend serving: Vite middleware in development, static dist/ + SPA fallback in production
  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === "false" ? { server: httpServer } : false,
      },
      appType: "spa",
    });
    viteServer = vite;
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
      if (err) {
        console.error("[HomeExa API Error]:", err);
        if (!res.headersSent) {
          res.status(500).json({
            error: "Terjadi kendala saat memproses permintaan ke database. Silakan coba lagi.",
          });
        }
        return;
      }
      next();
    },
  );

  let isShuttingDown = false;
  const shutdown = async (signal: string) => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    console.log(`[HomeExa] Received ${signal}, shutting down cleanly...`);
    try {
      if (viteServer) {
        await viteServer.close();
      }
      await new Promise<void>((resolve) => {
        httpServer.close(() => resolve());
        setTimeout(resolve, 2000).unref();
      });
      await db.close();
    } catch (err) {
      console.error("[HomeExa] Error during shutdown:", err);
    } finally {
      process.exit(0);
    }
  };

  process.once("SIGINT", () => void shutdown("SIGINT"));
  process.once("SIGTERM", () => void shutdown("SIGTERM"));

  httpServer.on("error", (err) => {
    console.error(`[HomeExa] HTTP server error on ${HOST}:${PORT}:`, err);
    void db.close().finally(() => process.exit(1));
  });

  httpServer.listen(PORT, HOST, () => {
    console.log(`${APP_CONFIG.brandName} server running on http://${HOST}:${PORT}`);
  });
}

startServer().catch(async (err) => {
  console.error("Failed to start server:", err);
  await db.close().catch(() => undefined);
  process.exit(1);
});
