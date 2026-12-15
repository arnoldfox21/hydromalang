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
      "Produk: Cleo 19L isi ulang Rp 22.000, Cleo 19L + Galon Baru Rp 50.000, Cleo 15L Rp 20.000, Cleo 12.8L Rp 19.000, Cleo Kecil 220ml Rp 20.000/dus.",
      "Promo & Ongkir: Gratis ongkir khusus Graha Merjosari Asri minimal belanja Rp 50.000 (estimasi antar 10-20 menit). Hanya antar barang sampai rumah, tidak melayani pasang ke dispenser.",
      "Pembayaran: COD (bayar di tempat), QRIS, atau Transfer Bank.",
      "Tugas bot: Hitung total harga otomatis, cek syarat gratis ongkir Rp 50.000, dan minta konfirmasi blok/nomor rumah + jam antar untuk rekap pesanan.",
    ].join(" "),
    fallbackReply:
      "Halo kak! Terima kasih sudah chat *Demo Bot Toko*.\n\n• Cleo 19L isi ulang: *Rp 22.000*\n• Cleo 15L: *Rp 20.000*\n• Cleo 12.8L: *Rp 19.000*\n\nGratis ongkir minimal belanja *Rp 50.000*. Mau pesan berapa galon dan kirim ke blok/alamat mana ya kak?",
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

  const cfg = getConfig();
  if (!cfg.apiKey) {
    return {
      reply: cfgScenario.fallbackReply,
      scenario,
      meta: { model: "fallback", cacheHit: false },
    };
  }

  const historyMessages = (input.history || []).slice(-4).map((turn) => ({
    role: turn.role,
    content: turn.content.replace(/\s+/g, " ").trim(),
  }));

  const systemPrompt = [
    `Kamu sedang berperan sebagai "${cfgScenario.botName}" di dalam simulasi Live Demo layar WhatsApp milik layanan Bot WhatsApp Hydro Malang.`,
    `Konteks bisnis skenario ini: ${cfgScenario.context}`,
    "ATURAN BALASAN WHATSAPP:",
    "1. Balas singkat, natural, ramah seperti admin WhatsApp profesional di Indonesia (maksimal 3-5 baris, boleh pakai *tebal* dan bullet •).",
    "2. Jika pelanggan memesan/menyebut jumlah item, hitung total harganya dengan tepat sesuai konteks.",
    "3. Akhiri dengan pertanyaan/arahan singkat yang mendorong konfirmasi (mis. alamat/jam/jadwal).",
    "4. Tolak topik di luar konteks bisnis skenario ini (politik, coding, dll).",
    "5. Kembalikan langsung teks balasan WhatsApp saja (tanpa JSON/markdown code block).",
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
        temperature: 0.3,
        max_tokens: 350,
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
    const reply = data.choices?.[0]?.message?.content?.trim();
    if (!reply) {
      return {
        reply: cfgScenario.fallbackReply,
        scenario,
        meta: { model: "fallback", cacheHit: false },
      };
    }

    const cacheHit =
      response.headers.get("x-litellm-cache-hit")?.toLowerCase() === "true" ||
      Boolean(response.headers.get("x-litellm-cache-key")?.trim());

    return {
      reply,
      scenario,
      meta: {
        model: data.model || cfg.model,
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
