import bcrypt from "bcryptjs";
import crypto from "crypto";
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
