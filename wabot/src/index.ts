import { createHash, timingSafeEqual } from "node:crypto";
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { clearTenantCache, generateTenantReply } from "./ai-responder.js";
import {
  checkDbHealth,
  closeDb,
  createTenant,
  deleteTenant,
  getTenant,
  listMessageLogs,
  listTenants,
  seedDefaultTenantIfEmpty,
  updateTenant,
} from "./db.js";
import { tenantManager } from "./tenant-manager.js";

const app = new Hono();

const KNOWN_DEFAULT_SECRETS = new Set([
  "hydromalang-dev-secret-change-in-prod",
  "change-this-to-a-long-random-secret",
]);

const INTERNAL_SECRET = (
  process.env.WABOT_INTERNAL_SECRET ||
  process.env.JWT_SECRET ||
  "hydromalang-dev-secret-change-in-prod"
).trim();

if (process.env.NODE_ENV === "production") {
  if (INTERNAL_SECRET.length < 16 || KNOWN_DEFAULT_SECRETS.has(INTERNAL_SECRET)) {
    throw new Error("[wabot] FATAL: WABOT_INTERNAL_SECRET must be set to a strong non-default secret in production.");
  }
}

function safeEqual(a: string, b: string): boolean {
  const hashA = createHash("sha256").update(a).digest();
  const hashB = createHash("sha256").update(b).digest();
  return timingSafeEqual(hashA, hashB);
}

app.get("/health", (c) => {
  if (!checkDbHealth()) {
    return c.json({ ok: false, service: "hydromalang-wabot" }, 503);
  }
  return c.json({ ok: true, service: "hydromalang-wabot" });
});

app.use("/internal/*", async (c, next) => {
  const provided = (c.req.header("X-Internal-Secret") || "").trim();
  if (!provided || !safeEqual(provided, INTERNAL_SECRET)) {
    return c.json({ error: "Forbidden" }, 403);
  }
  await next();
});

app.get("/internal/tenants", (c) => {
  const tenants = listTenants().map((tenant) => ({
    ...tenant,
    runtime: tenantManager.getRuntimeStatus(tenant.id),
  }));
  return c.json({ tenants });
});

app.post("/internal/tenants", async (c) => {
  const body = await c.req.json<Record<string, unknown>>().catch(() => null);
  if (!body || !String(body.name || "").trim()) {
    return c.json({ error: "Nama bisnis wajib diisi." }, 400);
  }

  const tenant = createTenant({
    id: body.id ? String(body.id) : undefined,
    name: String(body.name),
    plan: body.plan === "bisnis" ? "bisnis" : "starter",
    status:
      body.status === "active" || body.status === "expired" ? body.status : "paused",
    monthly_quota: body.monthly_quota ? Number(body.monthly_quota) : undefined,
    expires_at: body.expires_at ? String(body.expires_at) : null,
    business_profile: body.business_profile ? String(body.business_profile) : "",
    faq_text: body.faq_text ? String(body.faq_text) : "",
    catalog: Array.isArray(body.catalog) ? body.catalog : [],
    shipping_rules: body.shipping_rules ? String(body.shipping_rules) : "",
    admin_forward_phone: body.admin_forward_phone
      ? String(body.admin_forward_phone)
      : "",
    handover_minutes: body.handover_minutes ? Number(body.handover_minutes) : 45,
    auto_reply_enabled: body.auto_reply_enabled !== false,
  });

  return c.json(
    {
      tenant: {
        ...tenant,
        runtime: tenantManager.getRuntimeStatus(tenant.id),
      },
    },
    201
  );
});

app.put("/internal/tenants/:id", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json<Record<string, unknown>>().catch(() => null);
  if (!body || typeof body !== "object") {
    return c.json({ error: "Payload tidak valid." }, 400);
  }

  const sanitized: Record<string, unknown> = {};
  if (body.name !== undefined) {
    if (typeof body.name !== "string" || !body.name.trim()) {
      return c.json({ error: "Nama bisnis harus berupa teks." }, 400);
    }
    sanitized.name = body.name;
  }
  if (body.plan === "starter" || body.plan === "bisnis") sanitized.plan = body.plan;
  if (body.status === "active" || body.status === "paused" || body.status === "expired") {
    sanitized.status = body.status;
  }
  if (body.monthly_quota !== undefined) {
    const q = Number(body.monthly_quota);
    if (Number.isFinite(q)) sanitized.monthly_quota = q;
  }
  if (body.expires_at !== undefined) {
    sanitized.expires_at = body.expires_at === null ? null : String(body.expires_at);
  }
  if (typeof body.business_profile === "string") sanitized.business_profile = body.business_profile;
  if (typeof body.faq_text === "string") sanitized.faq_text = body.faq_text;
  if (Array.isArray(body.catalog)) sanitized.catalog = body.catalog;
  if (typeof body.shipping_rules === "string") sanitized.shipping_rules = body.shipping_rules;
  if (typeof body.admin_forward_phone === "string") sanitized.admin_forward_phone = body.admin_forward_phone;
  if (body.handover_minutes !== undefined) {
    const hm = Number(body.handover_minutes);
    if (Number.isFinite(hm)) sanitized.handover_minutes = hm;
  }
  if (typeof body.auto_reply_enabled === "boolean") sanitized.auto_reply_enabled = body.auto_reply_enabled;

  const updated = updateTenant(id, sanitized as Parameters<typeof updateTenant>[1]);
  if (!updated) {
    return c.json({ error: "Tenant tidak ditemukan." }, 404);
  }

  clearTenantCache(id);
  return c.json({
    tenant: {
      ...updated,
      runtime: tenantManager.getRuntimeStatus(id),
    },
  });
});

app.delete("/internal/tenants/:id", async (c) => {
  const id = c.req.param("id");
  await tenantManager.disconnectTenant(id, true).catch(() => {});
  tenantManager.deleteRuntime(id);
  clearTenantCache(id);
  const removed = deleteTenant(id);
  if (!removed) {
    return c.json({ error: "Tenant tidak ditemukan." }, 404);
  }
  return c.json({ ok: true });
});

app.post("/internal/tenants/:id/connect", async (c) => {
  const id = c.req.param("id");
  const tenant = getTenant(id);
  if (!tenant) {
    return c.json({ error: "Tenant tidak ditemukan." }, 404);
  }
  const body = (await c.req.json<Record<string, unknown>>().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  const forceReset = Boolean(body.forceReset);

  try {
    const runtime = await tenantManager.connectTenant(id, forceReset);
    return c.json({ runtime });
  } catch (err) {
    return c.json(
      { error: err instanceof Error ? err.message : "Gagal menghubungkan WhatsApp." },
      500
    );
  }
});

app.post("/internal/tenants/:id/pairing-code", async (c) => {
  const id = c.req.param("id");
  const tenant = getTenant(id);
  if (!tenant) {
    return c.json({ error: "Tenant tidak ditemukan." }, 404);
  }
  const body = await c.req.json<Record<string, unknown>>().catch(() => null);
  const phone = String(body?.phone || "").trim();
  if (!phone) {
    return c.json({ error: "Nomor WhatsApp wajib diisi." }, 400);
  }

  try {
    const code = await tenantManager.requestPairingCode(id, phone);
    return c.json({ code, runtime: tenantManager.getRuntimeStatus(id) });
  } catch (err) {
    return c.json(
      { error: err instanceof Error ? err.message : "Gagal membuat pairing code." },
      400
    );
  }
});

app.post("/internal/tenants/:id/disconnect", async (c) => {
  const id = c.req.param("id");
  const tenant = getTenant(id);
  if (!tenant) {
    return c.json({ error: "Tenant tidak ditemukan." }, 404);
  }
  const body = (await c.req.json<Record<string, unknown>>().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  const logout = Boolean(body.logout);

  const runtime = await tenantManager.disconnectTenant(id, logout);
  return c.json({ runtime });
});

app.post("/internal/tenants/:id/test-reply", async (c) => {
  const id = c.req.param("id");
  const tenant = getTenant(id);
  if (!tenant) {
    return c.json({ error: "Tenant tidak ditemukan." }, 404);
  }

  const body = await c.req.json<Record<string, unknown>>().catch(() => null);
  const message = String(body?.message || "").trim();
  if (!message) {
    return c.json({ error: "Pesan uji wajib diisi." }, 400);
  }

  const result = await generateTenantReply(tenant, message, []);
  return c.json(result);
});

app.get("/internal/tenants/:id/logs", (c) => {
  const id = c.req.param("id");
  const tenant = getTenant(id);
  if (!tenant) {
    return c.json({ error: "Tenant tidak ditemukan." }, 404);
  }
  const limit = Number(c.req.query("limit") || 30);
  const logs = listMessageLogs(id, limit);
  return c.json({ logs });
});

seedDefaultTenantIfEmpty();

const port = Number(process.env.PORT) || 3002;
serve({ fetch: app.fetch, port }, () => {
  console.log(`Hydro Malang Wabot running on port ${port}`);
  tenantManager.initStoredSessions().catch((err) => {
    console.warn("[wabot] initStoredSessions error:", err);
  });
});

process.on("SIGTERM", () => {
  tenantManager.shutdownAll();
  closeDb();
  process.exit(0);
});

process.on("SIGINT", () => {
  tenantManager.shutdownAll();
  closeDb();
  process.exit(0);
});
