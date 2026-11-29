import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

export const UPLOADS_ROOT = path.join(process.cwd(), "uploads");
const VARIANT_DIR = path.join(UPLOADS_ROOT, "variants");
const MAX_BYTES = 2 * 1024 * 1024;
const ALLOWED = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;

export function photo_public_url(photoPath: string | null | undefined) {
  if (!photoPath) return null;
  return `/uploads/${photoPath.replace(/^\/+/, "")}`;
}

export async function save_variant_photo(variantId: string, dataUrl: string) {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(
    dataUrl.trim(),
  );
  if (!match) {
    throw new Error("Provide a JPEG, PNG, or WebP image.");
  }
  const mime = match[1].toLowerCase() === "image/jpg" ? "image/jpeg" : match[1].toLowerCase();
  const extension = ALLOWED[mime as keyof typeof ALLOWED];
  if (!extension) {
    throw new Error("Provide a JPEG, PNG, or WebP image.");
  }
  const buffer = Buffer.from(match[2].replace(/\s+/g, ""), "base64");
  if (!buffer.length) throw new Error("Provide a JPEG, PNG, or WebP image.");
  if (buffer.length > MAX_BYTES) {
    throw new Error("Variant photos must be 2 MB or smaller.");
  }
  await mkdir(VARIANT_DIR, { recursive: true });
  const relative = `variants/${variantId}.${extension}`;
  await writeFile(path.join(UPLOADS_ROOT, relative), buffer);
  return { path: relative, mime };
}

export async function delete_variant_photo(photoPath: string | null | undefined) {
  if (!photoPath) return;
  const relative = photoPath.replace(/^\/+/, "");
  if (!relative.startsWith("variants/") || relative.includes("..")) return;
  try {
    await unlink(path.join(UPLOADS_ROOT, relative));
  } catch (error) {
    if (
      !(error && typeof error === "object" && "code" in error && error.code === "ENOENT")
    ) {
      throw error;
    }
  }
}
