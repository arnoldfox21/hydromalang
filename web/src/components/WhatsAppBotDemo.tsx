import { Fragment, useEffect, useRef, useState } from "react";
import { API_URL } from "@/lib/api";

type ScenarioId = "toko" | "cs" | "kost";
type DemoPhase = "playing" | "interactive";

interface WaMessage {
  id: string;
  sender: "user" | "bot";
  text: string;
  time: string;
  isLive?: boolean;
}

interface ScenarioMeta {
  id: ScenarioId;
  tabLabel: string;
  botName: string;
  incomingNumber: string;
  subtitle: string;
  quickPrompts: readonly string[];
  scriptedMessages: readonly Omit<WaMessage, "id" | "isLive">[];
}

const SCENARIOS: Record<ScenarioId, ScenarioMeta> = {
  toko: {
    id: "toko",
    tabLabel: "Depot Air / Toko",
    botName: "Bot Depot Hydro Malang",
    incomingNumber: "+62 812-3456-7890",
    subtitle: "Balas otomatis stok, total & ongkir",
    quickPrompts: [
      "Pesan 3 galon Cleo 15L ke Blok C2",
      "Cleo 12.8L ready? Berapa harganya?",
      "Bisa bayar pakai QRIS?",
    ],
    scriptedMessages: [
      {
        sender: "user",
        text: "Halo min, Cleo 15L masih ready? Mau pesan 3 galon ke Blok B5.",
        time: "09:12",
      },
      {
        sender: "bot",
        text: "Halo kak! Stok *Cleo Air 15L* ready ya 😊\n\nRingkasan pesanan:\n• 3x Cleo Air 15L @ Rp 20.000 = *Rp 60.000*\n• Ongkir Graha Merjosari Asri: *GRATIS* (min. Rp 50rb)\n\nMohon konfirmasi *nomor rumah & jam antar* ya kak (estimasi 10–20 menit).",
        time: "09:12",
      },
      {
        sender: "user",
        text: "Rumah B5 No. 12, antar sekarang ya. Bisa sekalian pasang ke dispenser?",
        time: "09:13",
      },
      {
        sender: "bot",
        text: "Siap kak, dicatat ke *Blok B5 No. 12*! Sebagai info, kurir kami hanya melayani *antar barang sampai rumah* (belum termasuk pasang ke dispenser).\n\nTotal tagihan *Rp 60.000* (COD/QRIS). Kurir segera meluncur 🚀",
        time: "09:13",
      },
    ],
  },
  cs: {
    id: "cs",
    tabLabel: "CS 24 Jam / Jasa",
    botName: "Bot CS Klinik Sehat",
    incomingNumber: "+62 857-9012-4411",
    subtitle: "Jawab FAQ & jadwal kunjungan 24/7",
    quickPrompts: [
      "Besok buka jam berapa?",
      "Tarif scaling gigi berapa?",
      "Daftar konsultasi besok jam 10 pagi",
    ],
    scriptedMessages: [
      {
        sender: "user",
        text: "Malam kak, besok Minggu klinik buka jam berapa? Tarif scaling gigi berapa?",
        time: "21:40",
      },
      {
        sender: "bot",
        text: "Selamat malam kak! Berikut info *Klinik Sehat Malang*:\n\n• Jam buka Minggu: *09.00 – 15.00 WIB*\n• Scaling Gigi: mulai *Rp 250.000*\n• Konsultasi Umum: *Rp 75.000*\n\nMau sekalian booking jadwal kunjungan besok kak?",
        time: "21:40",
      },
      {
        sender: "user",
        text: "Boleh, atas nama Budi untuk scaling jam 10.00 WIB.",
        time: "21:41",
      },
      {
        sender: "bot",
        text: "Booking tercatat ✅\n• Nama: *Budi*\n• Layanan: *Scaling Gigi*\n• Jadwal: *Minggu, 10.00 WIB*\n\nLokasi: Jl. Soekarno Hatta No. 18. Silakan datang 10 menit sebelum jadwal ya kak!",
        time: "21:41",
      },
    ],
  },
  kost: {
    id: "kost",
    tabLabel: "Kost / Booking",
    botName: "Bot Kost Merjosari",
    incomingNumber: "+62 813-7788-2210",
    subtitle: "Cek kamar kosong & jadwal survei",
    quickPrompts: [
      "Kamar AC masih ada yang kosong?",
      "Boleh survei lokasi sore ini?",
      "Berapa DP untuk booking kamar?",
    ],
    scriptedMessages: [
      {
        sender: "user",
        text: "Permisi kak, masih ada kamar kosong yang pakai AC dan kamar mandi dalam?",
        time: "14:05",
      },
      {
        sender: "bot",
        text: "Halo kak! Masih tersedia *1 kamar Tipe Exclusive*:\n• Fasilitas: *AC, KM Dalam, WiFi, Parkir Motor*\n• Harga: *Rp 1.350.000 / bulan*\n\nMau jadwalkan survei lokasi dulu atau langsung booking kak?",
        time: "14:05",
      },
      {
        sender: "user",
        text: "Mau survei besok jam 15.00 WIB bisa?",
        time: "14:06",
      },
      {
        sender: "bot",
        text: "Bisa kak! Jadwal survei dibuka setiap hari *09.00 – 17.00 WIB*.\n\nSaya catat jadwal survei *besok jam 15.00 WIB* ya. Jika cocok nanti bisa kunci kamar dengan DP *Rp 300.000*.",
        time: "14:06",
      },
    ],
  },
};

function getNowTime(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(
    now.getMinutes()
  ).padStart(2, "0")}`;
}

function renderFormattedText(text: string) {
  const lines = text.split("\n");
  return lines.map((line, lineIdx) => {
    const parts = line.split(/(\*[^*]+\*)/g);
    return (
      <Fragment key={lineIdx}>
        {parts.map((part, partIdx) => {
          if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
            return (
              <strong key={partIdx} className="font-bold">
                {part.slice(1, -1)}
              </strong>
            );
          }
          return <Fragment key={partIdx}>{part}</Fragment>;
        })}
        {lineIdx < lines.length - 1 && <br />}
      </Fragment>
    );
  });
}

export default function WhatsAppBotDemo() {
  const [scenario, setScenario] = useState<ScenarioId>("toko");
  const [demoPhase, setDemoPhase] = useState<DemoPhase>("playing");
  const [messages, setMessages] = useState<WaMessage[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [isLiveSending, setIsLiveSending] = useState(false);
  const [input, setInput] = useState("");
  const [replaySeed, setReplaySeed] = useState(0);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const counterRef = useRef(0);

  const activeScenario = SCENARIOS[scenario];

  useEffect(() => {
    let cancelled = false;
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];

    setDemoPhase("playing");
    setMessages([]);
    setIsTyping(false);

    const script = SCENARIOS[scenario].scriptedMessages;
    let delay = 350;

    script.forEach((step, index) => {
      if (step.sender === "bot") {
        timersRef.current.push(
          setTimeout(() => {
            if (!cancelled) setIsTyping(true);
          }, delay)
        );
        delay += 800;
      }

      timersRef.current.push(
        setTimeout(() => {
          if (cancelled) return;
          setIsTyping(false);
          counterRef.current += 1;
          setMessages((prev) => [
            ...prev,
            {
              id: `demo-${scenario}-${replaySeed}-${index}-${counterRef.current}`,
              ...step,
              isLive: false,
            },
          ]);
        }, delay)
      );

      delay += step.sender === "user" ? 500 : 950;
    });

    timersRef.current.push(
      setTimeout(() => {
        if (!cancelled) {
          setIsTyping(false);
          setDemoPhase("interactive");
        }
      }, delay + 250)
    );

    return () => {
      cancelled = true;
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
    };
  }, [scenario, replaySeed]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, isTyping, demoPhase]);

  const handleSkipDemo = () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
    setIsTyping(false);
    setMessages(
      activeScenario.scriptedMessages.map((step, index) => {
        counterRef.current += 1;
        return {
          id: `demo-${scenario}-skip-${index}-${counterRef.current}`,
          ...step,
          isLive: false,
        };
      })
    );
    setDemoPhase("interactive");
  };

  const sendLiveMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || isLiveSending) return;

    counterRef.current += 1;
    const userMsg: WaMessage = {
      id: `live-u-${counterRef.current}`,
      sender: "user",
      text,
      time: getNowTime(),
      isLive: true,
    };

    const history = messages
      .filter((m) => m.isLive)
      .slice(-4)
      .map((m) => ({
        role: (m.sender === "user" ? "user" : "assistant") as
          | "user"
          | "assistant",
        content: m.text.slice(0, 380),
      }));

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLiveSending(true);
    setIsTyping(true);

    try {
      const res = await fetch(`${API_URL}/api/bot-demo/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenario,
          message: text,
          history,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        reply?: string;
        message?: string;
      } | null;

      const replyText =
        res.ok && data?.reply
          ? data.reply
          : data?.message ||
            "Maaf, server demo sedang sibuk. Coba kirim ulang sebentar lagi ya.";

      counterRef.current += 1;
      setMessages((prev) => [
        ...prev,
        {
          id: `live-b-${counterRef.current}`,
          sender: "bot",
          text: replyText,
          time: getNowTime(),
          isLive: true,
        },
      ]);
    } catch {
      counterRef.current += 1;
      setMessages((prev) => [
        ...prev,
        {
          id: `live-err-${counterRef.current}`,
          sender: "bot",
          text: "Koneksi demo terputus sementara. Silakan coba lagi ya kak.",
          time: getNowTime(),
          isLive: true,
        },
      ]);
    } finally {
      setIsTyping(false);
      setIsLiveSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendLiveMessage(input);
  };

  return (
    <div className="w-full max-w-md mx-auto">
      {/* Scenario Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(SCENARIOS) as ScenarioId[]).map((key) => {
            const item = SCENARIOS[key];
            const active = key === scenario;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setScenario(key)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
                  active
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "bg-white border border-slate-200 text-slate-600 hover:border-emerald-400 hover:text-emerald-700"
                }`}
              >
                {item.tabLabel}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => setReplaySeed((s) => s + 1)}
          className="text-[11px] font-semibold text-sky-600 hover:text-sky-700 underline underline-offset-2"
        >
          Putar Ulang Demo
        </button>
      </div>

      {/* Realistic WhatsApp Phone Frame */}
      <div
        data-testid="wabot-phone-frame"
        className="h-[620px] sm:h-[660px] flex flex-col rounded-[2rem] border-[6px] border-slate-900 bg-slate-900 shadow-2xl overflow-hidden"
      >
        {/* Top WhatsApp Header */}
        <div className="shrink-0 bg-[#075E54] text-white px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {scenario === "toko" ? (
              <div className="w-9 h-9 rounded-full bg-white p-1 border border-emerald-300/40 flex items-center justify-center shrink-0 overflow-hidden">
                <img
                  src="/images/logo/logo-icon.webp"
                  alt="Hydro Malang"
                  width={28}
                  height={28}
                  className="w-full h-full object-contain"
                />
              </div>
            ) : (
              <div className="w-9 h-9 rounded-full bg-emerald-400/20 border border-emerald-300/40 flex items-center justify-center shrink-0 text-emerald-100 font-extrabold text-xs">
                AI
              </div>
            )}
            <div className="min-w-0">
              <div className="text-sm font-bold truncate">
                {activeScenario.botName}
              </div>
              <div className="text-[11px] text-emerald-100/90 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
                <span>{isTyping ? "sedang mengetik..." : "online • Bot Aktif"}</span>
              </div>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-bold uppercase tracking-wider shrink-0">
            Live Demo
          </span>
        </div>

        {/* Chat Area */}
        <div
          ref={chatScrollRef}
          className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-2.5 bg-[#ECE5DD]"
          style={{
            backgroundImage:
              "radial-gradient(rgba(7,94,84,0.06) 1px, transparent 1px)",
            backgroundSize: "16px 16px",
          }}
        >
          <div className="flex justify-center">
            <span className="px-2.5 py-1 rounded-lg bg-white/90 text-slate-700 text-[10px] font-semibold shadow-2xs text-center">
              Chat masuk dari nomor baru ({activeScenario.incomingNumber}) • Auto-Reply AI Aktif
            </span>
          </div>

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${
                msg.sender === "user" ? "justify-end" : "justify-start"
              }`}
            >
              <div
                className={`max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed shadow-2xs ${
                  msg.sender === "user"
                    ? "bg-[#DCF8C6] text-slate-900 rounded-tr-xs"
                    : "bg-white text-slate-800 rounded-tl-xs"
                }`}
              >
                <div className="break-words">{renderFormattedText(msg.text)}</div>
                <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-slate-500">
                  <span>{msg.time}</span>
                  {msg.sender === "user" && (
                    <span className="text-sky-500 font-bold" aria-hidden="true">
                      ✓✓
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}

          {isTyping && (
            <div className="flex justify-start">
              <div className="rounded-xl rounded-tl-xs bg-white px-3 py-2 text-xs text-slate-500 shadow-2xs">
                Bot sedang mengetik...
              </div>
            </div>
          )}

          {demoPhase === "interactive" && (
            <div className="flex justify-center pt-1">
              <span className="px-3 py-1 rounded-full bg-emerald-600/15 border border-emerald-600/30 text-emerald-900 text-[10px] font-bold">
                Simulasi selesai — sekarang giliran Anda coba chat ke Bot WA
              </span>
            </div>
          )}
        </div>

        {/* Bottom Area: Autonomous Status while playing, Interactive Input after */}
        <div className="shrink-0 bg-[#F0F2F5] border-t border-slate-200">
          {demoPhase === "playing" ? (
            <div className="px-3.5 py-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-slate-600 font-medium">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                <span>Simulasi auto-reply berjalan otomatis...</span>
              </div>
              <button
                type="button"
                onClick={handleSkipDemo}
                className="shrink-0 px-3 py-1.5 rounded-full bg-white border border-slate-300 hover:border-emerald-500 text-slate-700 hover:text-emerald-700 text-[11px] font-bold transition-colors"
              >
                Lewati &amp; Coba
              </button>
            </div>
          ) : (
            <>
              {/* Quick Prompts Strip */}
              <div className="px-2.5 py-2 flex gap-1.5 overflow-x-auto">
                {activeScenario.quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={isLiveSending}
                    onClick={() => void sendLiveMessage(prompt)}
                    className="shrink-0 rounded-full bg-white border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-emerald-500 hover:text-emerald-700 disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              {/* Interactive WhatsApp Input */}
              <form
                onSubmit={handleSubmit}
                className="px-2.5 pb-2.5 pt-1 flex items-center gap-2"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ketik pesan tes ke bot WA..."
                  aria-label="Ketik pesan simulasi ke Bot WhatsApp"
                  maxLength={300}
                  className="h-10 flex-1 rounded-full bg-white border border-slate-200 px-4 text-base sm:text-xs text-slate-900 outline-none focus:border-emerald-500"
                />
                <button
                  type="submit"
                  disabled={isLiveSending || !input.trim()}
                  aria-label="Kirim pesan tes"
                  className="h-10 w-10 rounded-full bg-[#075E54] hover:bg-[#064e46] text-white flex items-center justify-center shrink-0 disabled:opacity-50 transition-colors"
                >
                  <svg
                    className="w-4 h-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m22 2-7 20-4-9-9-4Z" />
                    <path d="M22 2 11 13" />
                  </svg>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
