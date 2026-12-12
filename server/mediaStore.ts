import crypto from "crypto";
import zlib from "zlib";
import { db, type SqlExecutor } from "./db.js";

export type MediaPurpose =
  | "avatar"
  | "provider_document"
  | "service_image"
  | "completion_proof"
  | "review_photo"
  | "gallery";

export type MediaAccessScope = "public" | "restricted";

export interface StoredMediaRecord {
  id: string;
  ownerUserId: string;
  purpose: MediaPurpose;
  accessScope: MediaAccessScope;
  originalName: string;
  mimeType: string;
  originalBytes: number;
  storedBytes: number;
  buffer: Buffer;
  createdAt: string;
}

interface MediaRow {
  id: string;
  owner_user_id: string;
  purpose: MediaPurpose;
  access_scope: MediaAccessScope;
  original_name: string;
  mime_type: string;
  original_bytes: number;
  stored_bytes: number;
  compression: string;
  content_base64: string;
  created_at: string;
}

const ALLOWED_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
  "application/pdf",
]);

const MAX_RAW_FILE_BYTES = 3 * 1024 * 1024;

export function parseBase64DataUrl(
  dataUrl: string,
): { mimeType: string; buffer: Buffer } | null {
  const trimmed = dataUrl.trim();
  const match = /^data:([a-z0-9.+/-]+);base64,([A-Za-z0-9+/=]+)$/i.exec(trimmed);
  if (!match) return null;
  const mimeType = match[1].toLowerCase() === "image/jpg" ? "image/jpeg" : match[1].toLowerCase();
  if (!ALLOWED_MIMES.has(mimeType)) return null;
  const buffer = Buffer.from(match[2], "base64");
  if (buffer.length === 0 || buffer.length > MAX_RAW_FILE_BYTES) return null;
  return { mimeType, buffer };
}

export async function saveDataUrlToMediaFile(
  input: {
    dataUrl: string;
    ownerUserId: string;
    purpose: MediaPurpose;
    accessScope: MediaAccessScope;
    originalName: string;
  },
  executor?: SqlExecutor,
): Promise<{ id: string; url: string; originalBytes: number; storedBytes: number; mimeType: string } | null> {
  const parsed = parseBase64DataUrl(input.dataUrl);
  if (!parsed) return null;

  const originalBytes = parsed.buffer.length;
  const gzipped = zlib.gzipSync(parsed.buffer, { level: 9 });
  const useGzip = gzipped.length < originalBytes;
  const finalBuffer = useGzip ? gzipped : parsed.buffer;
  const compression = useGzip ? "gzip" : "none";
  const storedBytes = finalBuffer.length;

  const id = `file-${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  const now = new Date().toISOString();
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
      now,
    ],
  );

  return {
    id,
    url: `/api/files/${id}`,
    originalBytes,
    storedBytes,
    mimeType: parsed.mimeType,
  };
}

export async function getMediaFileById(id: string): Promise<StoredMediaRecord | null> {
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) return null;
  const rows = await db.query<MediaRow>(
    `SELECT id, owner_user_id, purpose, access_scope, original_name, mime_type,
            original_bytes, stored_bytes, compression, content_base64, created_at
     FROM media_files WHERE id = $1`,
    [id],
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
    createdAt: row.created_at,
  };
}
