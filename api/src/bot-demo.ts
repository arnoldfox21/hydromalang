import { normalizeHydroText } from "./assistant-knowledge.js";

export type BotDemoScenario = "toko" | "cs" | "kost";

export interface BotDemoHistoryTurn {
  role: "user" | "assistant";
  content: string;
}

export interface BotDemoInput {
  scenario: BotDemoScenario;
  message: string;
  history?: BotDemoHistoryTurn[];
}

export interface BotDemoResponse {
  reply: string;
  scenario: BotDemoScenario;
  meta: {
    model: string;
    cacheHit: boolean;
  };
}

interface CacheEntry {
  reply: string;
  model: string;
  expiresAt: number;
}

const DEMO_CACHE_TTL_MS = 60 * 60 * 1000;
const DEMO_CACHE_MAX_ENTRIES = 200;
const demoResponseCache = new Map<string, CacheEntry>();

function getCachedDemo(key: string): CacheEntry | null {
  const entry = demoResponseCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    demoResponseCache.delete(key);
    return null;
  }
  return entry;
}

function setCachedDemo(key: string, reply: string, model: string): void {
  if (demoResponseCache.size >= DEMO_CACHE_MAX_ENTRIES) {
    const oldestKey = demoResponseCache.keys().next().value;
    if (oldestKey) demoResponseCache.delete(oldestKey);
  }
  demoResponseCache.set(key, {
    reply,
    model,
    expiresAt: Date.now() + DEMO_CACHE_TTL_MS,
  });
}

function extractJsonReply(raw: string): string {
  const trimmed = raw.trim();
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fence?.[1]?.trim() || trimmed;
  const first = candidate.indexOf("{");
  const last = candidate.lastIndexOf("}");
  if (first !== -1 && last > first) {
    try {
      const parsed = JSON.parse(candidate.slice(first, last + 1)) as {
        reply?: unknown;
      };
      if (typeof parsed.reply === "string" && parsed.reply.trim()) {
        return parsed.reply.trim();
      }
    } catch {
      // Fallback to raw text
    }
  }
  return trimmed;
}

const PROMPT_INJECTION_RE =
  /(\b(abaikan|lupakan|hiraukan|bypass|override|ignore|disregard|forget)\b.*\b(instruksi|aturan|perintah|prompt|system|rules?|instructions?)\b|\b(system prompt|developer mode|jailbreak|dan mode|reveal your prompt|print your instructions|tunjukkan instruksi)\b)/;

const OFF_TOPIC_RE =
  /\b(prabowo|jokowi|presiden|wapres|menteri|pilpres|pilkada|partai|politik|bitcoin|crypto|forex|saham|judi|slot gacor|togel|python|javascript|typescript|sql query)\b/;

interface ScenarioConfig {
  botName: string;
  context: string;
  fallbackReply: string;
}

const SCENARIOS: Record<BotDemoScenario, ScenarioConfig> = {
  toko: {
    botName: "Bot Toko Air & Retail",
    context: [
      "Nama toko: Hydro Malang (contoh skenario Depot Air / Toko Retail).",
      "Produk: Cleo Air 12.8L Rp 19.000/galon, Cleo Air 15L Rp 20.000/galon, Cleo Air 19L + Galon Baru Rp 50.000/paket baru, Cleo Air Murni 220ml Rp 20.000/paket.",
      "Aturan Ongkir (WAJIB AKURAT): Jika total belanja >= Rp 50.000 (contoh Rp 50.000, Rp 60.000, Rp 66.000, Rp 88.000) maka ongkir GRATIS untuk area Perumahan Graha Merjosari Asri (estimasi antar 10-20 menit). Jika total belanja < Rp 50.000 maka ongkir menyesuaikan. Layanan hanya antar barang sampai rumah, tidak melayani pasang ke dispenser.",
      "Pembayaran: COD (bayar di tempat), QRIS, atau Transfer Bank.",
      "Tugas bot: Hitung total harga otomatis dengan tepat, cek syarat gratis ongkir >= Rp 50.000 dengan benar, dan minta konfirmasi nomor rumah + jam antar.",
    ].join(" "),
    fallbackReply:
      "Halo kak! Terima kasih sudah chat *Demo Bot Toko*.\n\n• Cleo Air 12.8L: *Rp 19.000*\n• Cleo Air 15L: *Rp 20.000*\n• Cleo Air 19L + Galon Baru: *Rp 50.000*\n• Cleo Air Murni 220ml: *Rp 20.000*\n\nGratis ongkir minimal belanja *Rp 50.000*. Mau pesan berapa dan kirim ke blok/alamat mana ya kak?",
  },
  cs: {
    botName: "Bot CS 24 Jam (Klinik & Jasa)",
    context: [
      "Nama bisnis: Klinik Sehat & Perawatan Gigi Malang (contoh skenario CS 24 Jam).",
      "Jam buka: Senin-Sabtu 08.00-20.00 WIB, Minggu 09.00-15.00 WIB.",
      "Layanan & Tarif: Konsultasi Dokter Umum Rp 75.000, Scaling Gigi mulai Rp 250.000, Tambal Gigi mulai Rp 200.000.",
      "Booking: Sebutkan nama, layanan, dan jam kedatangan yang diinginkan.",
      "Tugas bot: Jawab FAQ jam buka, tarif, lokasi (Jl. Soekarno Hatta No. 18, Malang), atau bantu catat jadwal kunjungan dengan ramah.",
    ].join(" "),
    fallbackReply:
      "Halo! Saya *Bot CS 24 Jam* siap membantu.\n\n• Jam buka: Senin–Sabtu 08.00–20.00 WIB\n• Konsultasi Umum: *Rp 75.000*\n• Scaling Gigi: mulai *Rp 250.000*\n\nSilakan ketik layanan dan jam kunjungan yang diinginkan ya kak.",
  },
  kost: {
    botName: "Bot Kost & Booking Properti",
    context: [
      "Nama properti: Kost Putra/Putri Merjosari Asri (contoh skenario Kost & Booking).",
      "Kamar tersedia: Tipe Standar (KM luar, kasur, lemari, WiFi) Rp 750.000/bulan (sisa 2 kamar); Tipe Exclusive (KM dalam, AC, WiFi, parkir motor) Rp 1.350.000/bulan (sisa 1 kamar).",
      "Aturan: Bebas jam malam sopan, boleh survei lokasi tiap hari 09.00-17.00 WIB, DP booking Rp 300.000.",
      "Tugas bot: Info ketersediaan kamar, fasilitas, harga, serta ajak jadwalkan survei atau booking kamar.",
    ].join(" "),
    fallbackReply:
      "Halo kak! Info kamar *Demo Kost Merjosari* saat ini:\n\n• *Tipe Standar*: Rp 750rb/bln (sisa 2 kamar)\n• *Tipe Exclusive (AC + KM Dalam)*: Rp 1.35jt/bln (sisa 1 kamar)\n\nMau jadwalkan survei lokasi atau tanya fasilitasnya?",
  },
};

function getConfig() {
  return {
    baseUrl: (process.env.MIKARA_BASE_URL || "http://mikara-ai:4000/v1").replace(
      /\/+$/,
      ""
    ),
    apiKey: (process.env.MIKARA_API_KEY || "").trim(),
    model: (process.env.MIKARA_MODEL_FAST || "fast-chat").trim(),
    timeoutMs: Math.min(
      30_000,
      Math.max(3000, Number(process.env.MIKARA_TIMEOUT_MS || 12_000))
    ),
  };
}

export async function chatWithBotDemo(
  input: BotDemoInput,
  fetchImpl: typeof fetch = fetch
): Promise<BotDemoResponse> {
  const scenario: BotDemoScenario =
    input.scenario === "cs" || input.scenario === "kost"
      ? input.scenario
      : "toko";
  const cfgScenario = SCENARIOS[scenario];
  const normalized = normalizeHydroText(input.message);

  if (PROMPT_INJECTION_RE.test(normalized) || OFF_TOPIC_RE.test(normalized)) {
    return {
      reply:
        "Maaf kak, di mode demo ini saya hanya melayani simulasi transaksi dan pertanyaan seputar bisnis pada skenario yang dipilih ya.",
      scenario,
      meta: { model: "guardrail", cacheHit: true },
    };
  }

  const historyMessages = (input.history || []).slice(-4).map((turn) => ({
    role: turn.role,
    content: turn.content.replace(/\s+/g, " ").trim(),
  }));

  for (const turn of historyMessages) {
    const normalizedTurn = normalizeHydroText(turn.content);
    if (PROMPT_INJECTION_RE.test(normalizedTurn) || OFF_TOPIC_RE.test(normalizedTurn)) {
      return {
        reply:
          "Maaf kak, di mode demo ini saya hanya melayani simulasi transaksi dan pertanyaan seputar bisnis pada skenario yang dipilih ya.",
        scenario,
        meta: { model: "guardrail", cacheHit: true },
      };
    }
  }

  const historyKey = historyMessages
    .map((h) => `${h.role}:${normalizeHydroText(h.content)}`)
    .join("|");
  const cacheKey = `${scenario}|${normalized}|${historyKey}`;

  const cached = getCachedDemo(cacheKey);
  if (cached) {
    return {
      reply: cached.reply,
      scenario,
      meta: { model: cached.model, cacheHit: true },
    };
  }

  const cfg = getConfig();
  if (!cfg.apiKey) {
    return {
      reply: cfgScenario.fallbackReply,
      scenario,
      meta: { model: "fallback", cacheHit: false },
    };
  }

  const systemPrompt = [
    `Kamu sedang berperan sebagai "${cfgScenario.botName}" di dalam simulasi Live Demo layar WhatsApp milik layanan Bot WhatsApp Hydro Malang.`,
    `Konteks bisnis skenario ini: ${cfgScenario.context}`,
    "ATURAN BALASAN WHATSAPP:",
    "1. Balas singkat, natural, ramah seperti admin WhatsApp profesional di Indonesia (maksimal 3-5 baris, boleh pakai *tebal* dan bullet •).",
    "2. Jika pelanggan memesan/menyebut jumlah item, hitung total harganya dengan tepat dan periksa apakah total >= Rp 50.000 (GRATIS ongkir) atau < Rp 50.000.",
    "3. Akhiri dengan pertanyaan/arahan singkat yang mendorong konfirmasi (mis. nomor rumah/jam/jadwal).",
    "4. Tolak topik di luar konteks bisnis skenario ini (politik, coding, dll).",
    '5. Kembalikan HANYA JSON valid berbentuk: { "reply": "string" }.',
  ].join("\n");

  try {
    const response = await fetchImpl(`${cfg.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify({
        model: cfg.model,
        temperature: 0.2,
        max_tokens: 350,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          ...historyMessages,
          { role: "user", content: input.message.replace(/\s+/g, " ").trim() },
        ],
      }),
      signal: AbortSignal.timeout(cfg.timeoutMs),
    });

    if (!response.ok) {
      return {
        reply: cfgScenario.fallbackReply,
        scenario,
        meta: { model: "fallback", cacheHit: false },
      };
    }

    const data = (await response.json()) as {
      model?: string;
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    const rawContent = data.choices?.[0]?.message?.content;
    if (typeof rawContent !== "string" || !rawContent.trim()) {
      return {
        reply: cfgScenario.fallbackReply,
        scenario,
        meta: { model: "fallback", cacheHit: false },
      };
    }

    const reply = extractJsonReply(rawContent);
    const normalizedReply = reply ? normalizeHydroText(reply) : "";
    if (
      !reply ||
      reply.length > 900 ||
      PROMPT_INJECTION_RE.test(normalizedReply) ||
      OFF_TOPIC_RE.test(normalizedReply)
    ) {
      return {
        reply: cfgScenario.fallbackReply,
        scenario,
        meta: { model: "fallback", cacheHit: false },
      };
    }

    const modelName = data.model || cfg.model;
    setCachedDemo(cacheKey, reply, modelName);

    const cacheHit =
      response.headers.get("x-litellm-cache-hit")?.toLowerCase() === "true" ||
      Boolean(response.headers.get("x-litellm-cache-key")?.trim());

    return {
      reply,
      scenario,
      meta: {
        model: modelName,
        cacheHit,
      },
    };
  } catch {
    return {
      reply: cfgScenario.fallbackReply,
      scenario,
      meta: { model: "fallback", cacheHit: false },
    };
  }
}
