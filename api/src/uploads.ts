import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const UPLOAD_DIR = process.env.UPLOAD_DIR || "./uploads";
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

export const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const EXT_MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

const SAFE_FILENAME_RE = /^[a-zA-Z0-9._-]+$/;

export function detectImageType(buf: Buffer): { mime: string; ext: string } | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: "image/jpeg", ext: ".jpg" };
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { mime: "image/png", ext: ".png" };
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mime: "image/webp", ext: ".webp" };
  }
  return null;
}

export async function saveUploadedFile(
  file: File,
  options: { cdnBaseUrl?: string; apiBaseUrl: string }
): Promise<{ filename: string; url: string }> {
  const buf = Buffer.from(await file.arrayBuffer());
  const detected = detectImageType(buf);
  if (!detected) {
    throw new Error("INVALID_IMAGE_MAGIC");
  }

  const filename = `${Date.now().toString(36)}-${randomUUID().slice(0, 8)}${detected.ext}`;
  const targetPath = path.join(UPLOAD_DIR, filename);

  await fs.promises.writeFile(targetPath, buf);

  const cleanCdn = (options.cdnBaseUrl || "").trim().replace(/\/+$/, "");
  if (cleanCdn) {
    return {
      filename,
      url: `${cleanCdn}/${filename}`,
    };
  }

  const cleanApi = options.apiBaseUrl.trim().replace(/\/+$/, "");
  return {
    filename,
    url: `${cleanApi}/uploads/${filename}`,
  };
}

export function deleteUploadedFileByUrl(url: string | null | undefined): void {
  if (!url) return;

  let rawFilename = "";
  const cleanCdn = (process.env.PUBLIC_CDN_URL || "").trim().replace(/\/+$/, "");
  if (cleanCdn && url.startsWith(`${cleanCdn}/`)) {
    rawFilename = url.slice(cleanCdn.length + 1).split("?")[0];
  } else {
    const idx = url.indexOf("/uploads/");
    if (idx !== -1) {
      rawFilename = url.slice(idx + "/uploads/".length).split("?")[0];
    }
  }

  const safeFilename = path.basename(rawFilename);
  if (!safeFilename || !SAFE_FILENAME_RE.test(safeFilename) || safeFilename === "." || safeFilename === "..") {
    return;
  }

  const filePath = path.join(UPLOAD_DIR, safeFilename);
  if (fs.existsSync(filePath)) {
    try {
      const stat = fs.statSync(filePath);
      if (stat.isFile()) {
        fs.unlinkSync(filePath);
      }
    } catch (err) {
      console.warn("[Upload] Failed to delete old file:", filePath, err);
    }
  }
}

export function readUploadedFile(
  filename: string
): { buffer: Buffer; contentType: string } | null {
  const safeFilename = path.basename(filename);
  if (
    !safeFilename ||
    !SAFE_FILENAME_RE.test(safeFilename) ||
    safeFilename === "." ||
    safeFilename === ".."
  ) {
    return null;
  }

  const filePath = path.join(UPLOAD_DIR, safeFilename);
  if (!fs.existsSync(filePath)) return null;

  const stat = fs.statSync(filePath);
  if (!stat.isFile()) return null;

  const ext = path.extname(safeFilename).toLowerCase();
  const contentType = EXT_MIME[ext] || "application/octet-stream";
  return {
    buffer: fs.readFileSync(filePath),
    contentType,
  };
}
