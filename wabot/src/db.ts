import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import type {
  CatalogItem,
  CreateTenantInput,
  MessageLogRecord,
  TenantPlan,
  TenantRecord,
  TenantStatus,
  UpdateTenantInput,
} from "./types.js";

const DB_PATH = process.env.DB_PATH || "./data/wabot.db";
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

export const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("busy_timeout = 5000");
db.pragma("synchronous = NORMAL");
db.pragma("foreign_keys = ON");

export function checkDbHealth(): boolean {
  try {
    db.prepare("SELECT 1").get();
    return true;
  } catch {
    return false;
  }
}

export function closeDb(): void {
  try {
    db.close();
  } catch {
    // Ignore already closed
  }
}

db.exec(`
  CREATE TABLE IF NOT EXISTS wabot_tenants (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    plan TEXT NOT NULL DEFAULT 'starter',
    status TEXT NOT NULL DEFAULT 'paused',
    monthly_quota INTEGER NOT NULL DEFAULT 2000,
    monthly_used INTEGER NOT NULL DEFAULT 0,
    usage_month TEXT NOT NULL DEFAULT '',
    expires_at TEXT,
    business_profile TEXT NOT NULL DEFAULT '',
    faq_text TEXT NOT NULL DEFAULT '',
    catalog_json TEXT NOT NULL DEFAULT '[]',
    shipping_rules TEXT NOT NULL DEFAULT '',
    admin_forward_phone TEXT NOT NULL DEFAULT '',
    handover_minutes INTEGER NOT NULL DEFAULT 45,
    auto_reply_enabled INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS wabot_auth_sessions (
    tenant_id TEXT NOT NULL,
    key_id TEXT NOT NULL,
    data TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (tenant_id, key_id)
  );

  CREATE TABLE IF NOT EXISTS wabot_message_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tenant_id TEXT NOT NULL,
    sender_jid TEXT NOT NULL,
    sender_phone TEXT NOT NULL DEFAULT '',
    user_message TEXT NOT NULL,
    bot_reply TEXT NOT NULL,
    order_summary TEXT NOT NULL DEFAULT '',
    cache_hit INTEGER NOT NULL DEFAULT 0,
    latency_ms INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_wabot_logs_tenant_created
    ON wabot_message_logs(tenant_id, id DESC);
`);

function currentYearMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

function slugifyId(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return cleaned || `tenant-${Date.now()}`;
}

function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("08")) return `62${digits.slice(1)}`;
  return digits;
}

function parseCatalog(raw: string): CatalogItem[] {
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => ({
        name: String(item?.name || "").trim(),
        price: Math.max(0, Math.round(Number(item?.price) || 0)),
        unit: String(item?.unit || "/ pcs").trim(),
        in_stock: item?.in_stock !== false,
        note: item?.note ? String(item.note).trim() : "",
      }))
      .filter((item) => item.name.length > 0);
  } catch {
    return [];
  }
}

function sanitizeCatalog(items: CatalogItem[] | undefined): CatalogItem[] {
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => ({
      name: String(item?.name || "").trim(),
      price: Math.max(0, Math.round(Number(item?.price) || 0)),
      unit: String(item?.unit || "/ pcs").trim(),
      in_stock: item?.in_stock !== false,
      note: item?.note ? String(item.note).trim() : "",
    }))
    .filter((item) => item.name.length > 0);
}

function mapTenantRow(row: Record<string, unknown>): TenantRecord {
  const ym = currentYearMonth();
  const rowMonth = String(row.usage_month || "");
  const plan: TenantPlan = row.plan === "bisnis" ? "bisnis" : "starter";
  const status: TenantStatus =
    row.status === "active" || row.status === "expired" ? row.status : "paused";

  return {
    id: String(row.id),
    name: String(row.name || ""),
    plan,
    status,
    monthly_quota: Math.max(100, Number(row.monthly_quota) || 2000),
    monthly_used: rowMonth === ym ? Math.max(0, Number(row.monthly_used) || 0) : 0,
    usage_month: ym,
    expires_at: row.expires_at ? String(row.expires_at) : null,
    business_profile: String(row.business_profile || ""),
    faq_text: String(row.faq_text || ""),
    catalog: parseCatalog(String(row.catalog_json || "[]")),
    shipping_rules: String(row.shipping_rules || ""),
    admin_forward_phone: String(row.admin_forward_phone || ""),
    handover_minutes: Math.max(1, Number(row.handover_minutes) || 45),
    auto_reply_enabled: Number(row.auto_reply_enabled) === 1,
    created_at: String(row.created_at || ""),
    updated_at: String(row.updated_at || ""),
  };
}

export function listTenants(): TenantRecord[] {
  const rows = db
    .prepare("SELECT * FROM wabot_tenants ORDER BY created_at ASC")
    .all() as Record<string, unknown>[];
  return rows.map(mapTenantRow);
}

export function getTenant(id: string): TenantRecord | null {
  const row = db
    .prepare("SELECT * FROM wabot_tenants WHERE id = ?")
    .get(id) as Record<string, unknown> | undefined;
  return row ? mapTenantRow(row) : null;
}

export function createTenant(input: CreateTenantInput): TenantRecord {
  const baseId = slugifyId(input.id || input.name);
  let id = baseId;
  let suffix = 2;
  while (getTenant(id)) {
    id = `${baseId}-${suffix++}`;
  }

  const plan: TenantPlan = input.plan === "bisnis" ? "bisnis" : "starter";
  const status: TenantStatus =
    input.status === "active" || input.status === "expired" ? input.status : "paused";
  const defaultQuota = plan === "bisnis" ? 5000 : 2000;
  const ym = currentYearMonth();

  db.prepare(
    `INSERT INTO wabot_tenants (
      id, name, plan, status, monthly_quota, monthly_used, usage_month,
      expires_at, business_profile, faq_text, catalog_json, shipping_rules,
      admin_forward_phone, handover_minutes, auto_reply_enabled
    ) VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.name.trim(),
    plan,
    status,
    Math.max(100, Math.round(Number(input.monthly_quota) || defaultQuota)),
    ym,
    input.expires_at ? String(input.expires_at).trim() : null,
    String(input.business_profile || "").trim(),
    String(input.faq_text || "").trim(),
    JSON.stringify(sanitizeCatalog(input.catalog)),
    String(input.shipping_rules || "").trim(),
    normalizePhone(String(input.admin_forward_phone || "")),
    Math.max(1, Math.round(Number(input.handover_minutes) || 45)),
    input.auto_reply_enabled === false ? 0 : 1
  );

  return getTenant(id)!;
}

export function updateTenant(id: string, input: UpdateTenantInput): TenantRecord | null {
  const existing = getTenant(id);
  if (!existing) return null;

  const plan: TenantPlan =
    input.plan !== undefined ? (input.plan === "bisnis" ? "bisnis" : "starter") : existing.plan;
  const status: TenantStatus =
    input.status !== undefined
      ? input.status === "active" || input.status === "expired"
        ? input.status
        : "paused"
      : existing.status;

  db.prepare(
    `UPDATE wabot_tenants SET
      name = ?,
      plan = ?,
      status = ?,
      monthly_quota = ?,
      expires_at = ?,
      business_profile = ?,
      faq_text = ?,
      catalog_json = ?,
      shipping_rules = ?,
      admin_forward_phone = ?,
      handover_minutes = ?,
      auto_reply_enabled = ?,
      updated_at = datetime('now')
    WHERE id = ?`
  ).run(
    input.name !== undefined ? input.name.trim() : existing.name,
    plan,
    status,
    input.monthly_quota !== undefined
      ? Math.max(100, Math.round(Number(input.monthly_quota) || existing.monthly_quota))
      : existing.monthly_quota,
    input.expires_at !== undefined
      ? input.expires_at
        ? String(input.expires_at).trim()
        : null
      : existing.expires_at,
    input.business_profile !== undefined
      ? String(input.business_profile).trim()
      : existing.business_profile,
    input.faq_text !== undefined ? String(input.faq_text).trim() : existing.faq_text,
    input.catalog !== undefined
      ? JSON.stringify(sanitizeCatalog(input.catalog))
      : JSON.stringify(existing.catalog),
    input.shipping_rules !== undefined
      ? String(input.shipping_rules).trim()
      : existing.shipping_rules,
    input.admin_forward_phone !== undefined
      ? normalizePhone(String(input.admin_forward_phone))
      : existing.admin_forward_phone,
    input.handover_minutes !== undefined
      ? Math.max(1, Math.round(Number(input.handover_minutes) || 45))
      : existing.handover_minutes,
    input.auto_reply_enabled !== undefined
      ? input.auto_reply_enabled
        ? 1
        : 0
      : existing.auto_reply_enabled
        ? 1
        : 0,
    id
  );

  return getTenant(id);
}

export function deleteTenant(id: string): boolean {
  const tx = db.transaction(() => {
    db.prepare("DELETE FROM wabot_auth_sessions WHERE tenant_id = ?").run(id);
    db.prepare("DELETE FROM wabot_message_logs WHERE tenant_id = ?").run(id);
    const info = db.prepare("DELETE FROM wabot_tenants WHERE id = ?").run(id);
    return info.changes > 0;
  });
  return tx();
}

export function incrementTenantUsage(id: string): void {
  const ym = currentYearMonth();
  db.prepare(
    `UPDATE wabot_tenants
     SET monthly_used = CASE WHEN usage_month = ? THEN monthly_used + 1 ELSE 1 END,
         usage_month = ?,
         updated_at = datetime('now')
     WHERE id = ?`
  ).run(ym, ym, id);
}

// --- Baileys Auth State Helpers ---

export function getAuthData(tenantId: string, keyId: string): string | null {
  const row = db
    .prepare("SELECT data FROM wabot_auth_sessions WHERE tenant_id = ? AND key_id = ?")
    .get(tenantId, keyId) as { data: string } | undefined;
  return row?.data ?? null;
}

export function getAuthDataBatch(tenantId: string, keyIds: string[]): Map<string, string> {
  const map = new Map<string, string>();
  if (keyIds.length === 0) return map;
  const CHUNK_SIZE = 500;
  for (let i = 0; i < keyIds.length; i += CHUNK_SIZE) {
    const chunk = keyIds.slice(i, i + CHUNK_SIZE);
    const placeholders = chunk.map(() => "?").join(", ");
    const rows = db
      .prepare(
        `SELECT key_id, data FROM wabot_auth_sessions WHERE tenant_id = ? AND key_id IN (${placeholders})`
      )
      .all(tenantId, ...chunk) as Array<{ key_id: string; data: string }>;
    for (const row of rows) {
      map.set(row.key_id, row.data);
    }
  }
  return map;
}

export function setAuthData(tenantId: string, keyId: string, data: string): void {
  db.prepare(
    `INSERT INTO wabot_auth_sessions (tenant_id, key_id, data, updated_at)
     VALUES (?, ?, ?, datetime('now'))
     ON CONFLICT(tenant_id, key_id) DO UPDATE SET data = excluded.data, updated_at = datetime('now')`
  ).run(tenantId, keyId, data);
}

export function deleteAuthData(tenantId: string, keyId: string): void {
  db.prepare("DELETE FROM wabot_auth_sessions WHERE tenant_id = ? AND key_id = ?").run(
    tenantId,
    keyId
  );
}

export function clearTenantAuth(tenantId: string): void {
  db.prepare("DELETE FROM wabot_auth_sessions WHERE tenant_id = ?").run(tenantId);
}

export function hasTenantCreds(tenantId: string): boolean {
  const row = db
    .prepare("SELECT 1 FROM wabot_auth_sessions WHERE tenant_id = ? AND key_id = 'creds' LIMIT 1")
    .get(tenantId);
  return Boolean(row);
}

// --- Message Logs ---

const insertAndPruneLogTx = db.transaction(
  (entry: {
    tenantId: string;
    senderJid: string;
    senderPhone: string;
    userMessage: string;
    botReply: string;
    orderSummary: string;
    cacheHit: boolean;
    latencyMs: number;
  }) => {
    db.prepare(
      `INSERT INTO wabot_message_logs (
        tenant_id, sender_jid, sender_phone, user_message, bot_reply, order_summary, cache_hit, latency_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      entry.tenantId,
      entry.senderJid,
      entry.senderPhone,
      entry.userMessage,
      entry.botReply,
      entry.orderSummary,
      entry.cacheHit ? 1 : 0,
      Math.max(0, Math.round(entry.latencyMs))
    );

    // Keep latest 500 logs per tenant
    db.prepare(
      `DELETE FROM wabot_message_logs
       WHERE tenant_id = ? AND id NOT IN (
         SELECT id FROM wabot_message_logs WHERE tenant_id = ? ORDER BY id DESC LIMIT 500
       )`
    ).run(entry.tenantId, entry.tenantId);
  }
);

export function insertMessageLog(entry: {
  tenantId: string;
  senderJid: string;
  senderPhone: string;
  userMessage: string;
  botReply: string;
  orderSummary: string;
  cacheHit: boolean;
  latencyMs: number;
}): void {
  insertAndPruneLogTx(entry);
}

export function listMessageLogs(tenantId: string, limit = 30): MessageLogRecord[] {
  const safeLimit = Number.isFinite(limit) ? Math.min(100, Math.max(1, Math.floor(limit))) : 30;
  const rows = db
    .prepare(
      "SELECT * FROM wabot_message_logs WHERE tenant_id = ? ORDER BY id DESC LIMIT ?"
    )
    .all(tenantId, safeLimit) as Record<string, unknown>[];

  return rows.map((row) => ({
    id: Number(row.id),
    tenant_id: String(row.tenant_id),
    sender_jid: String(row.sender_jid),
    sender_phone: String(row.sender_phone || ""),
    user_message: String(row.user_message),
    bot_reply: String(row.bot_reply),
    order_summary: String(row.order_summary || ""),
    cache_hit: Number(row.cache_hit) === 1,
    latency_ms: Number(row.latency_ms) || 0,
    created_at: String(row.created_at || ""),
  }));
}

export function seedDefaultTenantIfEmpty(): void {
  const count = db.prepare("SELECT COUNT(*) AS cnt FROM wabot_tenants").get() as { cnt: number };
  if (count.cnt > 0) return;

  createTenant({
    id: "hydro-malang",
    name: "Hydro Malang (Air Murni Cleo)",
    plan: "bisnis",
    status: "paused",
    monthly_quota: 5000,
    business_profile: [
      "Nama Usaha: Hydro Malang",
      "Layanan: Pengiriman Air Murni Cleo Asli (sistem antar saja, tidak melayani pemasangan ke dispenser).",
      "Alamat Depot: Perumahan Graha Merjosari Asri Kavling A, Cluster Melati, Merjosari, Lowokwaru, Kota Malang.",
      "Jam Operasional: Setiap Hari 07.00 - 21.00 WIB.",
      "Estimasi Pengiriman: 10 - 20 menit untuk area Perumahan Graha Merjosari Asri.",
      "Kontak WhatsApp / Admin: +628133332112",
      "Shopee: https://shopee.co.id/hydromalang",
    ].join("\n"),
    faq_text: [
      "- Apakah bisa bantu pasang galon ke dispenser? Mohon maaf, kami hanya melayani pengiriman saja sampai alamat tujuan (tidak melayani pemasangan ke dispenser).",
      "- Apakah bisa beli di luar Graha Merjosari Asri? Untuk area luar kompleks, pemesanan bisa melalui Shopee Hydro Malang atau konfirmasi admin terlebih dahulu.",
      "- Apakah air Cleo asli? Ya, semua produk 100% Air Murni Cleo Asli bersegel pabrik.",
    ].join("\n"),
    catalog: [
      {
        name: "Cleo Galon 12.8 Liter (Isi Ulang)",
        price: 19000,
        unit: "/ galon",
        in_stock: true,
        note: "Tukar galon kosong Cleo 12.8L",
      },
      {
        name: "Cleo Galon 15 Liter (Isi Ulang)",
        price: 20000,
        unit: "/ galon",
        in_stock: true,
        note: "Tukar galon kosong Cleo 15L",
      },
      {
        name: "Cleo Galon 19 Liter + Galon",
        price: 50000,
        unit: "/ paket",
        in_stock: true,
        note: "Sudah termasuk galon baru + air, gratis ongkir",
      },
      {
        name: "Cleo Air Murni 220ml (Dus)",
        price: 20000,
        unit: "/ dus",
        in_stock: true,
        note: "Kemasan gelas praktis untuk tamu/acara",
      },
    ],
    shipping_rules:
      "Gratis ongkir khusus area Perumahan Graha Merjosari Asri (termasuk Cluster Melati) dengan minimal pembelian Rp 50.000. Jika total belanja di bawah Rp 50.000, ingatkan pelanggan bahwa gratis ongkir berlaku mulai Rp 50.000.",
    admin_forward_phone: "628133332112",
    handover_minutes: 45,
    auto_reply_enabled: true,
  });
}
