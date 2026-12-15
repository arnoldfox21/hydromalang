import { useEffect, useRef, useState } from "react";
import { API_URL } from "@/lib/api";
import { DEFAULT_SETTINGS } from "@/lib/defaults";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  suggestedLinks?: string[];
}

interface AssistantApiResponse {
  answer: string;
  suggestedLinks?: string[];
  meta?: {
    model: string;
    cacheHit: boolean;
  };
}

const QUICK_PROMPTS = [
  "Harga galon Cleo berapa?",
  "Syarat gratis ongkir apa?",
  "Bagaimana cara pesan?",
] as const;

const WELCOME_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "Halo! Saya Hydro Malang Assistant. Ada yang bisa saya bantu soal harga & stok Cleo, syarat gratis ongkir Graha Merjosari Asri, atau cara pesan?",
  suggestedLinks: ["/#produk", "/#order-section", "/#faq"],
};

function resolvePageContext(pathname: string): string {
  const path = pathname.toLowerCase();
  if (path.startsWith("/artikel")) return "artikel";
  if (path.startsWith("/tentang-kami")) return "tentang-kami";
  if (path.startsWith("/bot-wa")) return "bot-wa";
  return "beranda";
}

const HYDRO_LINK_LABELS: Readonly<Record<string, string>> = {
  "/#produk": "Katalog Produk",
  "/#order-section": "Form Pesan",
  "/#wilayah": "Area & Ongkir",
  "/#faq": "FAQ",
  "/tentang-kami/": "Tentang Kami",
  "/bot-wa/": "Bot WhatsApp AI",
  "/artikel/": "Artikel Edukasi",
  "/artikel/perbedaan-air-demineral-dan-air-mineral-biasa/":
    "Air Demineral vs Mineral",
  "/artikel/panduan-memilih-ukuran-galon-cleo-12-8l-15l-19l/":
    "Panduan Ukuran Galon",
  "/artikel/cara-menyimpan-galon-air-minum-agar-tetap-higienis/":
    "Tips Simpan Galon",
  "/artikel/kebutuhan-air-minum-harian-keluarga-di-malang/":
    "Kebutuhan Air Keluarga",
};

function isSafeSuggestedLink(href: string): boolean {
  return href.startsWith("/") || href.startsWith("https://");
}

function linkLabel(href: string): string {
  const normalized = href.startsWith("/artikel/") && !href.endsWith("/") ? `${href}/` : href;
  return HYDRO_LINK_LABELS[normalized] ?? HYDRO_LINK_LABELS[href] ?? href;
}

export default function FloatingAssistantWidget() {
  const [pathname, setPathname] = useState("/");
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const msgCounterRef = useRef(0);

  useEffect(() => {
    setPathname(window.location.pathname || "/");
  }, []);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, isPending]);

  if (pathname.startsWith("/admin")) {
    return null;
  }

  const sendQuestion = async (rawQuestion: string) => {
    const question = rawQuestion.trim();
    if (!question || isPending) return;

    setErrorText(null);
    msgCounterRef.current += 1;
    const userMsg: ChatMessage = {
      id: `u-${msgCounterRef.current}`,
      role: "user",
      content: question,
    };

    const nextHistory = messages
      .filter((m) => m.id !== "welcome")
      .slice(-4)
      .map((m) => ({
        role: m.role,
        content: m.content.replace(/\s+/g, " ").trim().slice(0, 480),
      }))
      .filter((m) => m.content.length > 0);

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsPending(true);

    try {
      const res = await fetch(`${API_URL}/api/assistant/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          pageContext: resolvePageContext(pathname),
          history: nextHistory,
        }),
      });

      const payload = (await res.json().catch(() => null)) as
        | (AssistantApiResponse & { message?: string })
        | null;

      if (!res.ok || !payload?.answer) {
        throw new Error(
          payload?.message ||
            "Hydro Malang Assistant sedang sibuk. Silakan coba lagi sebentar."
        );
      }

      msgCounterRef.current += 1;
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${msgCounterRef.current}`,
          role: "assistant",
          content: payload.answer,
          suggestedLinks: payload.suggestedLinks,
        },
      ]);
    } catch (err) {
      setErrorText(
        err instanceof Error
          ? err.message
          : "Gagal terhubung ke Hydro Malang Assistant."
      );
    } finally {
      setIsPending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  const handleReset = () => {
    setMessages([WELCOME_MESSAGE]);
    setErrorText(null);
  };

  const handleLinkClick = () => {
    if (typeof window !== "undefined" && window.innerWidth < 640) {
      setOpen(false);
    }
  };

  return (
    <div className="fixed right-4 bottom-5 sm:right-5 z-40 flex flex-col items-end gap-3">
      {open && (
        <section
          aria-label="Hydro Malang Assistant"
          className="flex h-[28rem] max-h-[75dvh] w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        >
          <header className="flex items-center justify-between gap-2 border-b border-slate-100 bg-sky-50 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white p-1 shadow-xs ring-1 ring-sky-200/80 shrink-0">
                <img
                  src="/images/logo/logo-icon.webp"
                  alt="Logo Hydro Malang"
                  width={28}
                  height={28}
                  className="h-full w-full object-contain"
                />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Hydro Malang Assistant
                </h2>
                <p className="text-[11px] text-slate-600">
                  Bantuan produk Cleo, ongkir &amp; cara pesan
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <a
                href={`https://wa.me/${DEFAULT_SETTINGS.wa_number}?text=Halo%20Hydro%20Malang,%20saya%20ingin%20bertanya%20atau%20pesan%20air%20minum%20Cleo.`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-emerald-500 transition-colors"
              >
                Chat WA
              </a>
              <button
                type="button"
                onClick={handleReset}
                aria-label="Reset percakapan"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-white hover:text-slate-800"
              >
                <svg
                  className="h-3.5 w-3.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                  <path d="M3 3v5h5" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup Hydro Malang Assistant"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-white hover:text-slate-800"
              >
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            </div>
          </header>

          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-3.5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col gap-1.5 ${
                  msg.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed ${
                    msg.role === "user"
                      ? "bg-sky-600 text-white"
                      : "border border-slate-200 bg-slate-50 text-slate-800"
                  }`}
                >
                  {msg.content}
                </div>
                {msg.role === "assistant" &&
                  msg.suggestedLinks &&
                  msg.suggestedLinks.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {msg.suggestedLinks.filter(isSafeSuggestedLink).map((href) => (
                        <a
                          key={href}
                          href={href}
                          onClick={handleLinkClick}
                          className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50/70 px-2 py-0.5 text-[11px] font-medium text-sky-700 hover:bg-sky-100"
                        >
                          <span>{linkLabel(href)}</span>
                          <svg
                            className="h-3 w-3"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M7 7h10v10" />
                            <path d="M7 17 17 7" />
                          </svg>
                        </a>
                      ))}
                    </div>
                  )}
              </div>
            ))}

            {messages.length === 1 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendQuestion(prompt)}
                    disabled={isPending}
                    className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-sky-500 hover:text-sky-700"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {isPending && (
              <div className="text-xs text-slate-500">Sedang mengetik...</div>
            )}

            {errorText && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {errorText}
              </div>
            )}
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-slate-100 p-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Tanya Hydro Malang Assistant..."
              aria-label="Tanya Hydro Malang Assistant"
              maxLength={400}
              className="h-9 flex-1 rounded-lg border border-slate-200 px-3 text-base sm:text-xs text-slate-900 outline-none focus:border-sky-500"
            />
            <button
              type="submit"
              disabled={isPending || !input.trim()}
              aria-label="Kirim pesan"
              className="inline-flex h-9 items-center justify-center rounded-lg bg-sky-600 px-3 text-white hover:bg-sky-700 disabled:opacity-50"
            >
              <svg
                className="h-3.5 w-3.5"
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
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={
          open ? "Tutup Hydro Malang Assistant" : "Buka Hydro Malang Assistant"
        }
        aria-expanded={open}
        className="inline-flex h-12 items-center gap-2 rounded-full bg-sky-600 px-4 text-xs font-semibold text-white shadow-lg shadow-sky-600/25 transition hover:bg-sky-700"
      >
        {open ? (
          <svg
            className="h-4 w-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        ) : (
          <img
            src="/images/logo/logo-icon.webp"
            alt=""
            aria-hidden="true"
            width={22}
            height={22}
            className="h-5 w-5 rounded-full bg-white p-0.5 object-contain"
          />
        )}
        <span>Asisten AI</span>
      </button>
    </div>
  );
}
