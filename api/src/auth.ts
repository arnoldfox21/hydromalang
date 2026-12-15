import { timingSafeEqual } from "node:crypto";
import type { Context, Next } from "hono";
import { sign, verify } from "hono/jwt";

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "admin@hydromalang.com").trim().toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "hydromalang123";
const JWT_SECRET = process.env.JWT_SECRET || "hydromalang-dev-secret-change-in-prod";

if (!process.env.JWT_SECRET) {
  console.warn(
    "[Auth] JWT_SECRET is not set. Using development fallback secret — set JWT_SECRET in production!"
  );
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export function verifyAdminCredentials(email: string, password: string): boolean {
  const normalizedEmail = email.trim().toLowerCase();
  return safeEqual(normalizedEmail, ADMIN_EMAIL) && safeEqual(password, ADMIN_PASSWORD);
}

export async function issueAdminToken(email: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  return sign(
    {
      sub: email.trim().toLowerCase(),
      role: "admin",
      iat: now,
      exp: now + 60 * 60 * 24 * 7, // 7 days
    },
    JWT_SECRET,
    "HS256"
  );
}

export async function requireAdmin(c: Context, next: Next) {
  const authHeader = c.req.header("Authorization") || "";
  if (!authHeader.startsWith("Bearer ")) {
    return c.json({ error: "Unauthorized. Silakan login terlebih dahulu." }, 401);
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    return c.json({ error: "Unauthorized. Token tidak ditemukan." }, 401);
  }

  try {
    const payload = await verify(token, JWT_SECRET, "HS256");
    c.set("adminEmail", String(payload.sub || ADMIN_EMAIL));
    await next();
  } catch {
    return c.json({ error: "Sesi login telah berakhir. Silakan login ulang." }, 401);
  }
}
