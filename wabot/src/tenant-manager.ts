import pino from "pino";
import QRCode from "qrcode";
import { generateTenantReply, type ChatTurn } from "./ai-responder.js";
import {
  clearTenantAuth,
  deleteAuthData,
  getAuthData,
  getAuthDataBatch,
  getTenant,
  hasTenantCreds,
  incrementTenantUsage,
  insertMessageLog,
  listTenants,
  setAuthData,
} from "./db.js";
import type { ConnectionState, TenantRecord, TenantRuntimeStatus } from "./types.js";

interface ConversationBucket {
  turns: ChatTurn[];
  updatedAt: number;
}

interface TenantRuntime {
  sock: any | null;
  connectionState: ConnectionState;
  botPhone: string | null;
  botName: string | null;
  qrDataUrl: string | null;
  qrUpdatedAt: string | null;
  connectedAt: string | null;
  lastDisconnectReason: string | null;
  reconnectTimer: NodeJS.Timeout | null;
  reconnectAttempts: number;
  starting: boolean;
  manualStop: boolean;
  botSentIds: Set<string>;
  handoverUntil: Map<string, number>;
  senderCooldownUntil: Map<string, number>;
  senderHourlyCount: Map<string, { count: number; resetAt: number }>;
  orderForwardDedup: Map<string, number>;
  conversations: Map<string, ConversationBucket>;
}

const MAX_RECONNECT_ATTEMPTS = 5;
const CONVERSATION_TTL_MS = 30 * 60 * 1000;
const SENDER_COOLDOWN_MS = 3000;
const SENDER_HOURLY_WINDOW_MS = 60 * 60 * 1000;
const SENDER_HOURLY_MAX = 20;
const ORDER_FORWARD_DEDUP_MS = 2 * 60 * 1000;
const MAX_MAP_ENTRIES = 2000;

let baileysModulePromise: Promise<any> | null = null;
async function loadBaileys(): Promise<any> {
  if (!baileysModulePromise) {
    baileysModulePromise = import("@whiskeysockets/baileys");
  }
  return baileysModulePromise;
}

function createEmptyRuntime(): TenantRuntime {
  return {
    sock: null,
    connectionState: "DISCONNECTED",
    botPhone: null,
    botName: null,
    qrDataUrl: null,
    qrUpdatedAt: null,
    connectedAt: null,
    lastDisconnectReason: null,
    reconnectTimer: null,
    reconnectAttempts: 0,
    starting: false,
    manualStop: false,
    botSentIds: new Set(),
    handoverUntil: new Map(),
    senderCooldownUntil: new Map(),
    senderHourlyCount: new Map(),
    orderForwardDedup: new Map(),
    conversations: new Map(),
  };
}

function extractPhoneFromJid(jid: string | undefined | null): string | null {
  if (!jid || jid.endsWith("@lid")) return null;
  const raw = jid.split("@")[0]?.split(":")[0] || "";
  const digits = raw.replace(/\D/g, "");
  return digits.length >= 8 ? digits : null;
}

function extractMessageText(msg: any): string {
  const m = msg?.message;
  if (!m) return "";
  if (typeof m.conversation === "string") return m.conversation.trim();
  if (typeof m.extendedTextMessage?.text === "string") return m.extendedTextMessage.text.trim();
  if (typeof m.imageMessage?.caption === "string") return m.imageMessage.caption.trim();
  if (typeof m.videoMessage?.caption === "string") return m.videoMessage.caption.trim();
  if (typeof m.buttonsResponseMessage?.selectedDisplayText === "string") {
    return m.buttonsResponseMessage.selectedDisplayText.trim();
  }
  if (typeof m.listResponseMessage?.title === "string") {
    return m.listResponseMessage.title.trim();
  }
  return "";
}

function isTenantExpired(tenant: TenantRecord): boolean {
  if (!tenant.expires_at) return false;
  const exp = new Date(tenant.expires_at);
  if (Number.isNaN(exp.getTime())) return false;
  return Date.now() > exp.getTime();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

class TenantManager {
  private runtimes = new Map<string, TenantRuntime>();
  private cleanupTimer: NodeJS.Timeout;

  constructor() {
    this.cleanupTimer = setInterval(() => this.pruneExpiredMaps(), 10 * 60 * 1000);
    this.cleanupTimer.unref();
  }

  private pruneExpiredMaps(): void {
    const now = Date.now();
    for (const rt of this.runtimes.values()) {
      for (const [k, exp] of rt.handoverUntil.entries()) {
        if (exp <= now) rt.handoverUntil.delete(k);
      }
      for (const [k, exp] of rt.senderCooldownUntil.entries()) {
        if (exp <= now) rt.senderCooldownUntil.delete(k);
      }
      for (const [k, bucket] of rt.senderHourlyCount.entries()) {
        if (bucket.resetAt <= now) rt.senderHourlyCount.delete(k);
      }
      for (const [k, exp] of rt.orderForwardDedup.entries()) {
        if (exp <= now) rt.orderForwardDedup.delete(k);
      }
      for (const [k, conv] of rt.conversations.entries()) {
        if (now - conv.updatedAt > CONVERSATION_TTL_MS) rt.conversations.delete(k);
      }
      for (const map of [
        rt.handoverUntil,
        rt.senderCooldownUntil,
        rt.senderHourlyCount,
        rt.orderForwardDedup,
        rt.conversations,
      ] as Array<Map<string, unknown>>) {
        while (map.size > MAX_MAP_ENTRIES) {
          const firstKey = map.keys().next().value;
          if (firstKey === undefined) break;
          map.delete(firstKey);
        }
      }
    }
  }

  deleteRuntime(tenantId: string): void {
    const rt = this.runtimes.get(tenantId);
    if (!rt) return;
    if (rt.reconnectTimer) {
      clearTimeout(rt.reconnectTimer);
      rt.reconnectTimer = null;
    }
    this.closeCurrentSocket(rt);
    this.runtimes.delete(tenantId);
  }

  private getOrCreateRuntime(tenantId: string): TenantRuntime {
    let rt = this.runtimes.get(tenantId);
    if (!rt) {
      rt = createEmptyRuntime();
      this.runtimes.set(tenantId, rt);
    }
    return rt;
  }

  getRuntimeStatus(tenantId: string): TenantRuntimeStatus {
    const rt = this.runtimes.get(tenantId);
    const hasSession = hasTenantCreds(tenantId);
    if (!rt) {
      return {
        connectionState: "DISCONNECTED",
        botPhone: null,
        botName: null,
        qrDataUrl: null,
        qrUpdatedAt: null,
        connectedAt: null,
        lastDisconnectReason: null,
        hasStoredSession: hasSession,
      };
    }
    return {
      connectionState: rt.connectionState,
      botPhone: rt.botPhone,
      botName: rt.botName,
      qrDataUrl: rt.qrDataUrl,
      qrUpdatedAt: rt.qrUpdatedAt,
      connectedAt: rt.connectedAt,
      lastDisconnectReason: rt.lastDisconnectReason,
      hasStoredSession: hasSession,
    };
  }

  private closeCurrentSocket(rt: TenantRuntime): void {
    if (!rt.sock) return;
    try {
      rt.sock.ev.removeAllListeners();
      rt.sock.ws?.close?.();
    } catch {
      // Ignore socket close error
    }
    rt.sock = null;
  }

  private async useSqliteAuthState(tenantId: string, baileys: any) {
    const { BufferJSON, initAuthCreds, proto } = baileys;

    const readCreds = () => {
      const raw = getAuthData(tenantId, "creds");
      if (!raw) return null;
      try {
        return JSON.parse(raw, BufferJSON.reviver);
      } catch {
        return null;
      }
    };

    const creds = readCreds() || initAuthCreds();

    return {
      state: {
        creds,
        keys: {
          get: async (type: string, ids: string[]) => {
            const data: Record<string, any> = {};
            if (!ids.length) return data;
            const dbKeys = ids.map((id) => `${type}-${id}`);
            const rowMap = getAuthDataBatch(tenantId, dbKeys);
            for (const id of ids) {
              const raw = rowMap.get(`${type}-${id}`);
              if (!raw) continue;
              try {
                let parsed = JSON.parse(raw, BufferJSON.reviver);
                if (
                  type === "app-state-sync-key" &&
                  parsed &&
                  proto?.Message?.AppStateSyncKeyData?.fromObject
                ) {
                  parsed = proto.Message.AppStateSyncKeyData.fromObject(parsed);
                }
                data[id] = parsed;
              } catch {
                // Skip corrupted key
              }
            }
            return data;
          },
          set: async (data: Record<string, Record<string, any>>) => {
            for (const category of Object.keys(data)) {
              for (const id of Object.keys(data[category])) {
                const value = data[category][id];
                const key = `${category}-${id}`;
                if (value) {
                  setAuthData(tenantId, key, JSON.stringify(value, BufferJSON.replacer));
                } else {
                  deleteAuthData(tenantId, key);
                }
              }
            }
          },
        },
      },
      saveCreds: async () => {
        setAuthData(tenantId, "creds", JSON.stringify(creds, BufferJSON.replacer));
      },
    };
  }

  async connectTenant(tenantId: string, forceReset = false): Promise<TenantRuntimeStatus> {
    const tenant = getTenant(tenantId);
    if (!tenant) {
      throw new Error("Tenant tidak ditemukan");
    }

    const rt = this.getOrCreateRuntime(tenantId);
    if (rt.starting) {
      return this.getRuntimeStatus(tenantId);
    }

    rt.starting = true;
    rt.manualStop = false;
    if (rt.reconnectTimer) {
      clearTimeout(rt.reconnectTimer);
      rt.reconnectTimer = null;
    }

    try {
      this.closeCurrentSocket(rt);
      if (forceReset) {
        clearTenantAuth(tenantId);
        rt.botPhone = null;
        rt.botName = null;
        rt.connectedAt = null;
      }

      rt.connectionState = "CONNECTING";
      rt.qrDataUrl = null;
      rt.qrUpdatedAt = null;
      rt.lastDisconnectReason = null;

      const baileys = await loadBaileys();
      const makeWASocket = baileys.makeWASocket || baileys.default;
      const { DisconnectReason, fetchLatestBaileysVersion, Browsers } = baileys;
      const { state, saveCreds } = await this.useSqliteAuthState(tenantId, baileys);

      let version: [number, number, number] = [2, 3000, 1015901307];
      try {
        const latest = await Promise.race([
          fetchLatestBaileysVersion(),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 5000)),
        ]);
        if (latest?.version) {
          version = latest.version;
        }
      } catch {
        // Fallback version tuple
      }

      const silentLogger = pino({ level: "silent" });
      const sock = makeWASocket({
        version,
        auth: state,
        printQRInTerminal: false,
        logger: silentLogger,
        browser: Browsers?.ubuntu
          ? Browsers.ubuntu("HydroMalang Bot")
          : ["HydroMalang", "Chrome", "122.0.0"],
        syncFullHistory: false,
        markOnlineOnConnect: false,
        generateHighQualityLinkPreview: false,
      });

      rt.sock = sock;

      sock.ev.on("creds.update", () => {
        saveCreds().catch((err: unknown) => {
          console.warn(`[wabot:${tenantId}] saveCreds error:`, err);
        });
      });

      sock.ev.on("connection.update", async (update: any) => {
        try {
          const { connection, lastDisconnect, qr } = update;

          if (qr) {
            try {
              rt.qrDataUrl = await QRCode.toDataURL(qr, { margin: 2, width: 300 });
              rt.qrUpdatedAt = new Date().toISOString();
              rt.connectionState = "QR_READY";
            } catch (err) {
              console.warn(`[wabot:${tenantId}] QR render error:`, err);
            }
          }

          if (connection === "open") {
            rt.connectionState = "CONNECTED";
            rt.qrDataUrl = null;
            rt.qrUpdatedAt = null;
            rt.connectedAt = new Date().toISOString();
            rt.lastDisconnectReason = null;
            rt.reconnectAttempts = 0;

            const userJid = sock.user?.id || state.creds?.me?.id;
            rt.botPhone = extractPhoneFromJid(userJid);
            rt.botName = sock.user?.name || state.creds?.me?.name || tenant.name;
            console.log(`[wabot:${tenantId}] Connected as ${rt.botPhone || "unknown"}`);
          }

          if (connection === "close") {
            const statusCode =
              lastDisconnect?.error?.output?.statusCode ?? lastDisconnect?.error?.statusCode;
            const reasonMsg =
              lastDisconnect?.error?.message || `Code ${statusCode ?? "unknown"}`;

            rt.connectionState = "DISCONNECTED";
            rt.qrDataUrl = null;
            rt.lastDisconnectReason = reasonMsg;

            const isLoggedOut =
              statusCode === DisconnectReason?.loggedOut || statusCode === 401;

            if (isLoggedOut) {
              clearTenantAuth(tenantId);
              rt.botPhone = null;
              rt.botName = null;
              rt.connectedAt = null;
              console.warn(`[wabot:${tenantId}] Logged out (401), session cleared.`);
              return;
            }

            if (!rt.manualStop && rt.reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
              rt.reconnectAttempts += 1;
              const delayMs = Math.min(30000, 3000 * rt.reconnectAttempts);
              rt.reconnectTimer = setTimeout(() => {
                this.connectTenant(tenantId, false).catch(() => {});
              }, delayMs);
            }
          }
        } catch (err) {
          console.warn(`[wabot:${tenantId}] connection.update error:`, err);
        }
      });

      sock.ev.on("messages.upsert", (event: any) => {
        if (event?.type !== "notify" || !Array.isArray(event?.messages)) return;
        for (const msg of event.messages) {
          this.handleIncomingMessage(tenantId, sock, rt, msg).catch((err) => {
            console.warn(`[wabot:${tenantId}] message handler error:`, err);
          });
        }
      });

      return this.getRuntimeStatus(tenantId);
    } finally {
      rt.starting = false;
    }
  }

  async requestPairingCode(tenantId: string, rawPhone: string): Promise<string> {
    const digits = rawPhone.replace(/\D/g, "");
    const phone = digits.startsWith("08") ? `62${digits.slice(1)}` : digits;
    if (phone.length < 10) {
      throw new Error("Nomor WhatsApp tidak valid (contoh: 6281234567890)");
    }

    const rt = this.getOrCreateRuntime(tenantId);
    if (!rt.sock || rt.connectionState === "DISCONNECTED") {
      await this.connectTenant(tenantId, false);
      // Wait briefly for socket handshake to be ready for pairing code
      for (let i = 0; i < 15; i += 1) {
        if (rt.sock && (rt.connectionState === "QR_READY" || rt.connectionState === "CONNECTING")) {
          break;
        }
        await sleep(300);
      }
    }

    if (!rt.sock) {
      throw new Error("Socket WhatsApp belum siap, coba lagi sebentar.");
    }
    if (rt.connectionState === "CONNECTED") {
      throw new Error("WhatsApp sudah terhubung.");
    }

    const code = await rt.sock.requestPairingCode(phone);
    return String(code);
  }

  async disconnectTenant(tenantId: string, logout = false): Promise<TenantRuntimeStatus> {
    const rt = this.getOrCreateRuntime(tenantId);
    rt.manualStop = true;
    if (rt.reconnectTimer) {
      clearTimeout(rt.reconnectTimer);
      rt.reconnectTimer = null;
    }

    if (logout && rt.sock) {
      try {
        await rt.sock.logout();
      } catch {
        // Ignore logout error
      }
    }

    this.closeCurrentSocket(rt);
    rt.connectionState = "DISCONNECTED";
    rt.qrDataUrl = null;
    rt.qrUpdatedAt = null;

    if (logout) {
      clearTenantAuth(tenantId);
      rt.botPhone = null;
      rt.botName = null;
      rt.connectedAt = null;
    }

    return this.getRuntimeStatus(tenantId);
  }

  private rememberBotSentId(rt: TenantRuntime, msgId: string | undefined): void {
    if (!msgId) return;
    rt.botSentIds.add(msgId);
    setTimeout(() => {
      rt.botSentIds.delete(msgId);
    }, 2 * 60 * 1000).unref?.();
  }

  private async handleIncomingMessage(
    tenantId: string,
    sock: any,
    rt: TenantRuntime,
    msg: any
  ): Promise<void> {
    const remoteJid: string = msg?.key?.remoteJid || "";
    if (
      !remoteJid ||
      remoteJid.endsWith("@g.us") ||
      remoteJid === "status@broadcast" ||
      remoteJid.endsWith("@newsletter")
    ) {
      return;
    }

    const tenant = getTenant(tenantId);
    if (!tenant) return;

    const msgId: string | undefined = msg?.key?.id;

    // Detect manual admin reply from phone -> pause bot for this customer (human handover)
    if (msg?.key?.fromMe) {
      if (msgId && rt.botSentIds.has(msgId)) {
        return;
      }
      const pauseMs = Math.max(1, tenant.handover_minutes) * 60 * 1000;
      rt.handoverUntil.set(remoteJid, Date.now() + pauseMs);
      return;
    }

    const text = extractMessageText(msg);
    if (!text) return;

    if (tenant.status !== "active" || !tenant.auto_reply_enabled) return;
    if (isTenantExpired(tenant)) return;
    if (tenant.monthly_used >= tenant.monthly_quota) return;

    const now = Date.now();
    const handoverExp = rt.handoverUntil.get(remoteJid) || 0;
    if (handoverExp > now) return;

    const cooldownExp = rt.senderCooldownUntil.get(remoteJid) || 0;
    if (cooldownExp > now) return;
    rt.senderCooldownUntil.set(remoteJid, now + SENDER_COOLDOWN_MS);

    const hourlyBucket = rt.senderHourlyCount.get(remoteJid);
    if (!hourlyBucket || hourlyBucket.resetAt <= now) {
      rt.senderHourlyCount.set(remoteJid, { count: 1, resetAt: now + SENDER_HOURLY_WINDOW_MS });
    } else if (hourlyBucket.count >= SENDER_HOURLY_MAX) {
      return;
    } else {
      hourlyBucket.count += 1;
    }

    // Maintain lightweight per-sender conversation history (last 6 turns, 30-min TTL)
    let bucket = rt.conversations.get(remoteJid);
    if (!bucket || now - bucket.updatedAt > CONVERSATION_TTL_MS) {
      bucket = { turns: [], updatedAt: now };
    }

    try {
      await sock.sendPresenceUpdate("composing", remoteJid).catch(() => {});
      const delayMs = 1200 + Math.floor(Math.random() * 1000);
      await sleep(delayMs);

      const aiResult = await generateTenantReply(tenant, text, bucket.turns);

      const sent = await sock.sendMessage(
        remoteJid,
        { text: aiResult.reply },
        { quoted: msg }
      );
      this.rememberBotSentId(rt, sent?.key?.id);
      await sock.sendPresenceUpdate("paused", remoteJid).catch(() => {});

      bucket.turns.push({ role: "user", content: text });
      bucket.turns.push({ role: "assistant", content: aiResult.reply });
      if (bucket.turns.length > 6) {
        bucket.turns = bucket.turns.slice(-6);
      }
      bucket.updatedAt = Date.now();
      rt.conversations.set(remoteJid, bucket);

      const senderPhone = extractPhoneFromJid(remoteJid) || remoteJid.split("@")[0] || "";
      incrementTenantUsage(tenantId);
      insertMessageLog({
        tenantId,
        senderJid: remoteJid,
        senderPhone,
        userMessage: text,
        botReply: aiResult.reply,
        orderSummary: aiResult.orderSummary,
        cacheHit: aiResult.cacheHit,
        latencyMs: aiResult.latencyMs,
      });

      // Forward confirmed order summary to admin WA for Bisnis plan
      if (
        tenant.plan === "bisnis" &&
        aiResult.orderConfirmed &&
        aiResult.orderSummary &&
        tenant.admin_forward_phone
      ) {
        const dedupUntil = rt.orderForwardDedup.get(remoteJid) || 0;
        if (Date.now() > dedupUntil) {
          rt.orderForwardDedup.set(remoteJid, Date.now() + ORDER_FORWARD_DEDUP_MS);
          const adminJid = `${tenant.admin_forward_phone}@s.whatsapp.net`;
          const forwardText = [
            `*[REKAP ORDER BARU - ${tenant.name}]*`,
            `Pelanggan: ${senderPhone ? `+${senderPhone}` : remoteJid}`,
            "",
            aiResult.orderSummary,
          ].join("\n");
          const forwarded = await sock
            .sendMessage(adminJid, { text: forwardText })
            .catch(() => null);
          this.rememberBotSentId(rt, forwarded?.key?.id);
        }
      }
    } catch (err) {
      console.warn(`[wabot:${tenantId}] Failed to reply to ${remoteJid}:`, err);
    }
  }

  async initStoredSessions(): Promise<void> {
    const tenants = listTenants();
    for (const tenant of tenants) {
      if (tenant.status === "active" && hasTenantCreds(tenant.id)) {
        console.log(`[wabot] Auto-connecting stored session for tenant: ${tenant.id}`);
        this.connectTenant(tenant.id, false).catch((err) => {
          console.warn(`[wabot:${tenant.id}] Auto-connect failed:`, err);
        });
      }
    }
  }

  shutdownAll(): void {
    for (const [tenantId, rt] of this.runtimes.entries()) {
      rt.manualStop = true;
      if (rt.reconnectTimer) {
        clearTimeout(rt.reconnectTimer);
        rt.reconnectTimer = null;
      }
      this.closeCurrentSocket(rt);
      console.log(`[wabot:${tenantId}] Socket closed on shutdown.`);
    }
  }
}

export const tenantManager = new TenantManager();
