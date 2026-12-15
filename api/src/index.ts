import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import {
  chatWithHydroAssistant,
  clearAssistantCache,
  type AssistantHistoryTurn,
} from "./assistant.js";
import { chatWithBotDemo, type BotDemoScenario } from "./bot-demo.js";
import {
  issueAdminToken,
  requireAdmin,
  revokeAdminToken,
  verifyAdminCredentials,
} from "./auth.js";
import {
  checkDbHealth,
  closeDb,
  countProductsByImage,
  createBrand,
  createCoverage,
  createFaq,
  createProduct,
  deleteBrand,
  deleteCoverage,
  deleteFaq,
  deleteProduct,
  getProductById,
  getProducts,
  getSiteData,
  seedDefaultData,
  updateBrand,
  updateCoverage,
  updateFaq,
  updateProduct,
  upsertSettings,
} from "./db.js";
import {
  ALLOWED_IMAGE_TYPES,
  deleteUploadedFileByUrl,
  MAX_IMAGE_SIZE_BYTES,
  readUploadedFile,
  saveUploadedFile,
} from "./uploads.js";

type AppEnv = {
  Variables: {
    adminEmail: string;
  };
};

const app = new Hono<AppEnv>();

const defaultCorsOrigin =
  process.env.NODE_ENV === "production" ? "https://hydromalang.com" : "*";
const rawCorsOrigins = (process.env.CORS_ORIGIN || defaultCorsOrigin)
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

// Security headers on all API responses
app.use("*", async (c, next) => {
  await next();
  c.header("X-Content-Type-Options", "nosniff");
  c.header("X-Frame-Options", "DENY");
  c.header("Referrer-Policy", "no-referrer");
});

// Body size limits
app.use(
  "/api/admin/upload",
  bodyLimit({
    maxSize: 6 * 1024 * 1024,
    onError: (c) => c.json({ error: "Ukuran gambar maksimal 5 MB." }, 413),
  })
);
app.use("/api/*", async (c, next) => {
  if (c.req.path === "/api/admin/upload") {
    return next();
  }
  return bodyLimit({
    maxSize: 100 * 1024,
    onError: (c) => c.json({ error: "Payload terlalu besar." }, 413),
  })(c, next);
});

const MAX_RATE_LIMIT_ENTRIES = 10_000;

// Simple in-memory rate limiter for /api/auth/login (max 10 attempts / 15 min per IP)
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 10;

// In-memory rate limiter for /api/assistant/chat (max 20 requests / 5 min per IP)
const assistantAttempts = new Map<string, { count: number; resetAt: number }>();
const ASSISTANT_WINDOW_MS = 5 * 60 * 1000;
const ASSISTANT_MAX_ATTEMPTS = 20;

function checkRateLimit(
  store: Map<string, { count: number; resetAt: number }>,
  ip: string,
  windowMs: number,
  maxAttempts: number
): boolean {
  const now = Date.now();
  if (store.size > 1000) {
    for (const [key, val] of store.entries()) {
      if (now > val.resetAt) store.delete(key);
    }
  }
  if (store.size >= MAX_RATE_LIMIT_ENTRIES && !store.has(ip)) {
    const oldestKey = store.keys().next().value;
    if (oldestKey !== undefined) store.delete(oldestKey);
  }
  const entry = store.get(ip);
  if (!entry || now > entry.resetAt) {
    store.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxAttempts) {
    return false;
  }
  entry.count += 1;
  return true;
}

function checkLoginRateLimit(ip: string): boolean {
  return checkRateLimit(loginAttempts, ip, LOGIN_WINDOW_MS, LOGIN_MAX_ATTEMPTS);
}

function checkAssistantRateLimit(ip: string): boolean {
  return checkRateLimit(
    assistantAttempts,
    ip,
    ASSISTANT_WINDOW_MS,
    ASSISTANT_MAX_ATTEMPTS
  );
}

app.use(
  "*",
  cors({
    origin: (origin) => {
      if (rawCorsOrigins.includes("*")) return origin || "*";
      if (!origin) return rawCorsOrigins[0] || "*";
      return rawCorsOrigins.includes(origin) ? origin : "";
    },
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
    maxAge: 86400,
  })
);

function buildProductPayload(body: Record<string, unknown>, image: string) {
  const rawOriginal = body.original_price;
  const parsedOriginal =
    rawOriginal !== null && rawOriginal !== undefined && rawOriginal !== ""
      ? Math.round(Number(rawOriginal))
      : null;
  const original_price =
    parsedOriginal !== null && Number.isFinite(parsedOriginal) && parsedOriginal > 0
      ? parsedOriginal
      : null;

  const promo_type =
    body.promo_type === "discount_amount" ? "discount_amount" : "free_item";
  const promo_buy_qty = Math.max(0, Math.round(Number(body.promo_buy_qty) || 0));
  const promo_free_qty =
    promo_buy_qty > 0 && promo_type === "free_item"
      ? Math.max(0, Math.round(Number(body.promo_free_qty) || 0))
      : 0;
  const promo_discount_amount =
    promo_buy_qty > 0 && promo_type === "discount_amount"
      ? Math.max(0, Math.round(Number(body.promo_discount_amount) || 0))
      : 0;

  return {
    name: String(body.name || "").trim(),
    brand: String(body.brand || "Cleo").trim(),
    price: Math.max(0, Math.round(Number(body.price) || 0)),
    original_price,
    promo_type: promo_type as "free_item" | "discount_amount",
    promo_buy_qty,
    promo_free_qty,
    promo_discount_amount,
    unit: String(body.unit || "/ galon").trim(),
    badge: String(body.badge || "").trim(),
    description: String(body.description || "").trim(),
    image,
    popular: Boolean(body.popular),
    in_stock: body.in_stock !== false,
    features: Array.isArray(body.features) ? body.features.map(String) : [],
    wa_text: String(body.wa_text || "").trim(),
    sort_order: Number(body.sort_order) || 0,
  };
}

function cleanupImageIfUnused(imageUrl: string | null | undefined, excludeId?: string) {
  if (!imageUrl) return;
  if (countProductsByImage(imageUrl, excludeId) === 0) {
    deleteUploadedFileByUrl(imageUrl);
  }
}

function isSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith("/")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function isDuplicatePkError(err: unknown): boolean {
  return (
    err instanceof Error &&
    "code" in err &&
    (err as { code?: string }).code === "SQLITE_CONSTRAINT_PRIMARYKEY"
  );
}

// Health check
app.get("/health", (c) => {
  if (!checkDbHealth()) {
    return c.json({ ok: false, status: "unhealthy" }, 503);
  }
  return c.json({ ok: true, status: "healthy" });
});

// Public Storefront Data
app.get("/api/site-data", (c) => {
  c.header("Cache-Control", "public, max-age=30, stale-while-revalidate=60");
  return c.json(getSiteData());
});

// Public Hydro Malang AI Assistant
app.post("/api/assistant/chat", async (c) => {
  const ip =
    c.req.header("cf-connecting-ip") ||
    c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";

  if (!checkAssistantRateLimit(ip)) {
    return c.json(
      { message: "Terlalu banyak pertanyaan. Silakan tunggu beberapa menit." },
      429
    );
  }

  const body = (await c.req.json().catch(() => null)) as {
    question?: unknown;
    pageContext?: unknown;
    history?: unknown;
  } | null;

  const rawQuestion =
    typeof body?.question === "string" ? body.question.trim() : "";
  if (!rawQuestion || rawQuestion.length > 400) {
    return c.json(
      { message: "Pertanyaan wajib diisi (maksimal 400 karakter)." },
      400
    );
  }

  const pageContext =
    typeof body?.pageContext === "string"
      ? body.pageContext.trim().slice(0, 60)
      : undefined;

  const history: AssistantHistoryTurn[] = Array.isArray(body?.history)
    ? body.history
        .slice(-4)
        .filter(
          (item): item is { role: "user" | "assistant"; content: string } =>
            Boolean(item) &&
            typeof item === "object" &&
            ((item as { role?: unknown }).role === "user" ||
              (item as { role?: unknown }).role === "assistant") &&
            typeof (item as { content?: unknown }).content === "string"
        )
        .map((item) => ({
          role: item.role,
          content: item.content.trim().slice(0, 500),
        }))
        .filter((item) => item.content.length > 0)
    : [];

  const result = await chatWithHydroAssistant(
    { question: rawQuestion, pageContext, history },
    getSiteData()
  );

  return c.json(result, 200);
});

// Live WhatsApp Bot Demo endpoint
app.post("/api/bot-demo/chat", async (c) => {
  const ip =
    c.req.header("cf-connecting-ip") ||
    c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";

  if (!checkAssistantRateLimit(ip)) {
    return c.json(
      { message: "Terlalu banyak percobaan demo. Tunggu sebentar ya." },
      429
    );
  }

  const body = (await c.req.json().catch(() => null)) as {
    scenario?: unknown;
    message?: unknown;
    history?: unknown;
  } | null;

  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!message || message.length > 300) {
    return c.json(
      { message: "Pesan wajib diisi (maksimal 300 karakter)." },
      400
    );
  }

  const scenario: BotDemoScenario =
    body?.scenario === "cs" || body?.scenario === "kost"
      ? body.scenario
      : "toko";

  const history: AssistantHistoryTurn[] = Array.isArray(body?.history)
    ? body.history
        .slice(-4)
        .filter(
          (item): item is { role: "user" | "assistant"; content: string } =>
            Boolean(item) &&
            typeof item === "object" &&
            ((item as { role?: unknown }).role === "user" ||
              (item as { role?: unknown }).role === "assistant") &&
            typeof (item as { content?: unknown }).content === "string"
        )
        .map((item) => ({
          role: item.role,
          content: item.content.trim().slice(0, 400),
        }))
        .filter((item) => item.content.length > 0)
    : [];

  const result = await chatWithBotDemo({ scenario, message, history });
  return c.json(result, 200);
});

// Serve uploaded images from Docker volume
app.get("/uploads/:filename", (c) => {
  const filename = c.req.param("filename");
  const file = readUploadedFile(filename);
  if (!file) {
    return c.json({ error: "File not found" }, 404);
  }
  return new Response(new Uint8Array(file.buffer), {
    status: 200,
    headers: {
      "Content-Type": file.contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
});

// Auth Routes
app.post("/api/auth/login", async (c) => {
  const ip =
    c.req.header("cf-connecting-ip") ||
    c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";

  if (!checkLoginRateLimit(ip)) {
    return c.json(
      { error: "Terlalu banyak percobaan login. Coba lagi dalam 15 menit." },
      429
    );
  }

  const body = await c.req.json().catch(() => ({}));
  const email = String(body.email || "");
  const password = String(body.password || "");

  if (!verifyAdminCredentials(email, password)) {
    return c.json({ error: "Email atau password salah." }, 401);
  }

  const token = await issueAdminToken(email);
  return c.json({
    token,
    user: { email: email.trim().toLowerCase() },
  });
});

app.get("/api/auth/me", requireAdmin, (c) => {
  return c.json({ user: { email: c.get("adminEmail") } });
});

app.post("/api/auth/logout", async (c) => {
  const authHeader = c.req.header("Authorization") || "";
  if (authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice("Bearer ".length).trim();
    await revokeAdminToken(token);
  }
  return c.json({ ok: true });
});

// Protected Admin Routes
app.use("/api/admin/*", requireAdmin);
app.use("/api/admin/*", async (c, next) => {
  await next();
  if (
    ["POST", "PUT", "DELETE"].includes(c.req.method) &&
    !c.req.path.startsWith("/api/admin/upload") &&
    c.res.status < 400
  ) {
    clearAssistantCache();
  }
});

app.get("/api/admin/site-data", (c) => {
  return c.json({ ...getSiteData(), isSeeded: true });
});

// Products CRUD
app.get("/api/admin/products", (c) => {
  return c.json({ products: getProducts() });
});

app.post("/api/admin/products", async (c) => {
  const body = await c.req.json<Record<string, unknown>>().catch(() => null);
  if (!body || typeof body !== "object") {
    return c.json({ error: "Payload JSON tidak valid." }, 400);
  }
  const id =
    String(body.id || "").trim() ||
    `${String(body.name || "produk")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")}-${Date.now().toString(36)}`;

  const image = String(
    body.image || "https://cdn.hydromalang.com/cleo-galon-19L.webp"
  ).trim();
  if (!isSafeUrl(image)) {
    return c.json({ error: "URL gambar tidak valid." }, 400);
  }

  try {
    const product = createProduct({
      id,
      ...buildProductPayload(body, image),
    });
    return c.json({ product });
  } catch (err) {
    if (isDuplicatePkError(err)) {
      return c.json({ error: "ID produk sudah ada." }, 409);
    }
    throw err;
  }
});

app.put("/api/admin/products", async (c) => {
  const body = await c.req.json<Record<string, unknown>>().catch(() => null);
  if (!body || typeof body !== "object") {
    return c.json({ error: "Payload JSON tidak valid." }, 400);
  }
  if (!body.id) {
    return c.json({ error: "ID produk wajib diisi." }, 400);
  }

  const existing = getProductById(String(body.id));
  const newImage = String(
    body.image || "https://cdn.hydromalang.com/cleo-galon-19L.webp"
  ).trim();
  if (!isSafeUrl(newImage)) {
    return c.json({ error: "URL gambar tidak valid." }, 400);
  }

  const product = updateProduct({
    id: String(body.id),
    ...buildProductPayload(body, newImage),
  });
  if (!product) {
    return c.json({ error: "Produk tidak ditemukan." }, 404);
  }

  if (existing?.image && existing.image !== newImage) {
    cleanupImageIfUnused(existing.image, product.id);
  }

  return c.json({ product });
});

app.delete("/api/admin/products", (c) => {
  const id = c.req.query("id");
  if (!id) {
    return c.json({ error: "ID produk wajib diisi." }, 400);
  }

  const existing = getProductById(id);
  const deleted = deleteProduct(id);
  if (!deleted) {
    return c.json({ error: "Produk tidak ditemukan." }, 404);
  }

  if (existing?.image) {
    cleanupImageIfUnused(existing.image, id);
  }

  return c.json({ ok: true });
});

// Brands CRUD
app.post("/api/admin/brands", async (c) => {
  const body = await c.req.json<Record<string, unknown>>().catch(() => null);
  if (!body || typeof body !== "object") {
    return c.json({ error: "Payload JSON tidak valid." }, 400);
  }
  const id =
    String(body.id || "").trim() ||
    String(body.name || "brand")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

  try {
    const brand = createBrand({
      id,
      name: String(body.name || "").trim(),
      status: String(body.status || "Segera Hadir").trim(),
      available: Boolean(body.available),
      description: String(body.description || "").trim(),
      sort_order: Number(body.sort_order) || 0,
    });
    return c.json({ brand });
  } catch (err) {
    if (isDuplicatePkError(err)) {
      return c.json({ error: "ID merek sudah ada." }, 409);
    }
    throw err;
  }
});

app.put("/api/admin/brands", async (c) => {
  const body = await c.req.json<Record<string, unknown>>().catch(() => null);
  if (!body || typeof body !== "object") {
    return c.json({ error: "Payload JSON tidak valid." }, 400);
  }
  if (!body.id) {
    return c.json({ error: "ID merek wajib diisi." }, 400);
  }

  const brand = updateBrand({
    id: String(body.id),
    name: String(body.name || "").trim(),
    status: String(body.status || "Segera Hadir").trim(),
    available: Boolean(body.available),
    description: String(body.description || "").trim(),
    sort_order: Number(body.sort_order) || 0,
  });
  if (!brand) {
    return c.json({ error: "Merek tidak ditemukan." }, 404);
  }
  return c.json({ brand });
});

app.delete("/api/admin/brands", (c) => {
  const id = c.req.query("id");
  if (!id) {
    return c.json({ error: "ID merek wajib diisi." }, 400);
  }
  if (!deleteBrand(id)) {
    return c.json({ error: "Merek tidak ditemukan." }, 404);
  }
  return c.json({ ok: true });
});

// Settings
app.put("/api/admin/settings", async (c) => {
  const body = await c.req.json<Record<string, unknown>>().catch(() => null);
  if (!body || typeof body !== "object") {
    return c.json({ error: "Payload JSON tidak valid." }, 400);
  }
  const shopeeUrl = String(body.shopee_url || "https://shopee.co.id/hydromalang").trim();
  if (!isSafeUrl(shopeeUrl)) {
    return c.json({ error: "URL Shopee tidak valid." }, 400);
  }
  const settings = upsertSettings({
    id: "default",
    wa_number: String(body.wa_number || "628133332112").trim(),
    shopee_url: shopeeUrl,
    free_shipping_area: String(body.free_shipping_area || "").trim(),
    delivery_estimate: String(body.delivery_estimate || "").trim(),
    operational_hours: String(body.operational_hours || "").trim(),
    promo_badge: String(body.promo_badge || "").trim(),
  });
  return c.json({ settings });
});

// Coverage Areas & FAQs
app.post("/api/admin/content", async (c) => {
  const body = await c.req.json<Record<string, unknown>>().catch(() => null);
  if (!body || typeof body !== "object") {
    return c.json({ error: "Payload JSON tidak valid." }, 400);
  }
  const type = String(body.type || "faq");
  const id = String(body.id || "").trim() || `${type}-${Date.now().toString(36)}`;

  if (type === "coverage") {
    const item = createCoverage({
      id,
      name: String(body.name || "").trim(),
      note: String(body.note || "").trim(),
      status: String(body.status || "Bisa via Shopee").trim(),
      is_primary: Boolean(body.is_primary),
      sub_areas: Array.isArray(body.sub_areas) ? body.sub_areas.map(String) : [],
      estimate: String(body.estimate || "").trim(),
      badge: String(body.badge || "").trim(),
      sort_order: Number(body.sort_order) || 0,
    });
    return c.json({ item });
  }

  const item = createFaq({
    id,
    question: String(body.question || "").trim(),
    answer: String(body.answer || "").trim(),
    shopee_link: Boolean(body.shopee_link),
    sort_order: Number(body.sort_order) || 0,
  });
  return c.json({ item });
});

app.put("/api/admin/content", async (c) => {
  const body = await c.req.json<Record<string, unknown>>().catch(() => null);
  if (!body || typeof body !== "object") {
    return c.json({ error: "Payload JSON tidak valid." }, 400);
  }
  if (!body.id) {
    return c.json({ error: "ID wajib diisi." }, 400);
  }

  if (body.type === "coverage") {
    const item = updateCoverage({
      id: String(body.id),
      name: String(body.name || "").trim(),
      note: String(body.note || "").trim(),
      status: String(body.status || "Bisa via Shopee").trim(),
      is_primary: Boolean(body.is_primary),
      sub_areas: Array.isArray(body.sub_areas) ? body.sub_areas.map(String) : [],
      estimate: String(body.estimate || "").trim(),
      badge: String(body.badge || "").trim(),
      sort_order: Number(body.sort_order) || 0,
    });
    if (!item) return c.json({ error: "Wilayah tidak ditemukan." }, 404);
    return c.json({ item });
  }

  const item = updateFaq({
    id: String(body.id),
    question: String(body.question || "").trim(),
    answer: String(body.answer || "").trim(),
    shopee_link: Boolean(body.shopee_link),
    sort_order: Number(body.sort_order) || 0,
  });
  if (!item) return c.json({ error: "FAQ tidak ditemukan." }, 404);
  return c.json({ item });
});

app.delete("/api/admin/content", (c) => {
  const id = c.req.query("id");
  const type = c.req.query("type");
  if (!id || !type) {
    return c.json({ error: "ID dan type wajib diisi." }, 400);
  }
  const ok = type === "coverage" ? deleteCoverage(id) : deleteFaq(id);
  if (!ok) {
    return c.json({ error: "Data tidak ditemukan." }, 404);
  }
  return c.json({ ok: true });
});

// Seed default data
app.post("/api/admin/seed", (c) => {
  seedDefaultData();
  return c.json({ ok: true, data: getSiteData() });
});

// Upload to Docker volume
app.post("/api/admin/upload", async (c) => {
  try {
    const formData = await c.req.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return c.json({ error: "File gambar tidak ditemukan." }, 400);
    }

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      return c.json(
        { error: "Format file harus JPG, PNG, atau WebP." },
        { status: 400 }
      );
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      return c.json({ error: "Ukuran gambar maksimal 5 MB." }, 400);
    }

    const requestOrigin = new URL(c.req.url).origin;
    const saved = await saveUploadedFile(file, {
      cdnBaseUrl: process.env.PUBLIC_CDN_URL,
      apiBaseUrl: process.env.PUBLIC_API_URL || requestOrigin,
    });

    return c.json({ url: saved.url, path: `/uploads/${saved.filename}` });
  } catch (err) {
    if (err instanceof Error && err.message === "INVALID_IMAGE_MAGIC") {
      return c.json({ error: "File bukan gambar JPG, PNG, atau WebP yang valid." }, 400);
    }
    console.error("[Upload] Failed:", err);
    return c.json({ error: "Gagal mengunggah gambar." }, 500);
  }
});

app.delete("/api/admin/upload", async (c) => {
  try {
    const body = await c.req.json();
    deleteUploadedFileByUrl(String(body.url || ""));
    return c.json({ ok: true });
  } catch {
    return c.json({ error: "Gagal menghapus file." }, 400);
  }
});

// Proxy Admin Wabot management requests to internal wabot service
app.all("/api/admin/wabot/*", async (c) => {
  const wabotBaseUrl = (process.env.WABOT_BASE_URL || "http://wabot:3002").replace(/\/+$/, "");
  const internalSecret = (
    process.env.WABOT_INTERNAL_SECRET ||
    process.env.JWT_SECRET ||
    "hydromalang-dev-secret-change-in-prod"
  ).trim();

  const url = new URL(c.req.url);
  const subPath = url.pathname.replace(/^\/api\/admin\/wabot\/?/, "");
  if (subPath.includes("..") || /%2e/i.test(subPath)) {
    return c.json({ error: "Path tidak valid." }, 400);
  }
  const targetUrl = `${wabotBaseUrl}/internal/${subPath}${url.search}`;

  const method = c.req.method.toUpperCase();
  const hasBody = method !== "GET" && method !== "HEAD" && method !== "OPTIONS";
  const bodyText = hasBody ? await c.req.text() : undefined;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const upstream = await fetch(targetUrl, {
      method,
      headers: {
        "X-Internal-Secret": internalSecret,
        ...(bodyText ? { "Content-Type": c.req.header("Content-Type") || "application/json" } : {}),
      },
      body: bodyText || undefined,
      signal: controller.signal,
    });

    const responseText = await upstream.text();
    const contentType = upstream.headers.get("Content-Type") || "application/json";
    return new Response(responseText, {
      status: upstream.status,
      headers: { "Content-Type": contentType },
    });
  } catch (err) {
    console.warn("[Wabot Proxy] Upstream error:", err instanceof Error ? err.message : err);
    return c.json(
      { error: "Layanan Bot WhatsApp sedang tidak dapat dihubungi." },
      503
    );
  } finally {
    clearTimeout(timer);
  }
});

const port = Number(process.env.PORT) || 3001;
const server = serve({ fetch: app.fetch, port }, (info) => {
  console.log(`[Hydro Malang API] Listening on http://0.0.0.0:${info.port}`);
});

function shutdown() {
  server.close(() => {
    closeDb();
    process.exit(0);
  });
  setTimeout(() => {
    closeDb();
    process.exit(0);
  }, 3000).unref();
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
