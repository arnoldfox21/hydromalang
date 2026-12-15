import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import type { Context, Next } from "hono";
import { sign, verify } from "hono/jwt";

const KNOWN_DEFAULT_SECRETS = new Set([
  "hydromalang123",
  "hydromalang-dev-secret-change-in-prod",
  "change-this-to-a-long-random-secret",
]);

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "admin@hydromalang.com").trim().toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "hydromalang123";
const JWT_SECRET = process.env.JWT_SECRET || "hydromalang-dev-secret-change-in-prod";

if (process.env.NODE_ENV === "production") {
  if (!process.env.JWT_SECRET || JWT_SECRET.length < 16 || KNOWN_DEFAULT_SECRETS.has(JWT_SECRET)) {
    throw new Error("[Auth] FATAL: JWT_SECRET must be set to a strong non-default secret (>=16 chars) in production.");
  }
  if (!process.env.ADMIN_PASSWORD || KNOWN_DEFAULT_SECRETS.has(ADMIN_PASSWORD)) {
    throw new Error("[Auth] FATAL: ADMIN_PASSWORD must be set to a non-default password in production.");
  }
} else if (!process.env.JWT_SECRET) {
  console.warn(
    "[Auth] JWT_SECRET is not set. Using development fallback secret — set JWT_SECRET in production!"
  );
}

const revokedJtis = new Map<string, number>();

function pruneRevokedJtis(now: number): void {
  if (revokedJtis.size < 200) return;
  for (const [jti, exp] of revokedJtis.entries()) {
    if (exp <= now) revokedJtis.delete(jti);
  }
}

function safeEqual(a: string, b: string): boolean {
  const hashA = createHash("sha256").update(a).digest();
  const hashB = createHash("sha256").update(b).digest();
  return timingSafeEqual(hashA, hashB);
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
      jti: randomUUID(),
      iat: now,
      exp: now + 60 * 60 * 24, // 24 hours
    },
    JWT_SECRET,
    "HS256"
  );
}

export async function revokeAdminToken(token: string): Promise<void> {
  if (!token) return;
  try {
    const payload = await verify(token, JWT_SECRET, "HS256");
    if (typeof payload.jti === "string" && payload.jti) {
      const now = Math.floor(Date.now() / 1000);
      pruneRevokedJtis(now);
      const exp = typeof payload.exp === "number" ? payload.exp : now + 60 * 60 * 24;
      revokedJtis.set(payload.jti, exp);
    }
  } catch {
    // Ignore invalid/expired token on logout
  }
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
    if (payload.role !== "admin") {
      return c.json({ error: "Forbidden." }, 403);
    }
    if (typeof payload.jti === "string") {
      const exp = revokedJtis.get(payload.jti);
      if (exp !== undefined) {
        const now = Math.floor(Date.now() / 1000);
        if (exp > now) {
          return c.json({ error: "Sesi login telah berakhir. Silakan login ulang." }, 401);
        }
        revokedJtis.delete(payload.jti);
      }
    }
    c.set("adminEmail", String(payload.sub || ADMIN_EMAIL));
    await next();
  } catch {
    return c.json({ error: "Sesi login telah berakhir. Silakan login ulang." }, 401);
  }
}
