import fs from "node:fs";
import path from "node:path";

const UPLOAD_DIR = process.env.UPLOAD_DIR || "./uploads";
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

export const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/svg+xml",
]);

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const EXT_MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
};

export async function saveUploadedFile(
  file: File,
  publicBaseUrl: string
): Promise<{ filename: string; url: string }> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const filename = `${Date.now().toString(36)}-${safeName}`;
  const targetPath = path.join(UPLOAD_DIR, filename);

  const arrayBuffer = await file.arrayBuffer();
  fs.writeFileSync(targetPath, Buffer.from(arrayBuffer));

  const cleanBase = publicBaseUrl.replace(/\/+$/, "");
  return {
    filename,
    url: `${cleanBase}/uploads/${filename}`,
  };
}

export function deleteUploadedFileByUrl(url: string | null | undefined): void {
  if (!url) return;
  const idx = url.indexOf("/uploads/");
  if (idx === -1) return;

  const rawFilename = url.slice(idx + "/uploads/".length).split("?")[0];
  const safeFilename = path.basename(rawFilename);
  if (!safeFilename) return;

  const filePath = path.join(UPLOAD_DIR, safeFilename);
  if (fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch (err) {
      console.warn("[Upload] Failed to delete old file:", filePath, err);
    }
  }
}

export function readUploadedFile(
  filename: string
): { buffer: Buffer; contentType: string } | null {
  const safeFilename = path.basename(filename);
  if (!safeFilename) return null;

  const filePath = path.join(UPLOAD_DIR, safeFilename);
  if (!fs.existsSync(filePath)) return null;

  const ext = path.extname(safeFilename).toLowerCase();
  const contentType = EXT_MIME[ext] || "application/octet-stream";
  return {
    buffer: fs.readFileSync(filePath),
    contentType,
  };
}
