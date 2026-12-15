export default function Hero({
  promoBadge = "Stok Resmi Cleo • Gratis Ongkir GMA (Min. Belanja Rp 50rb)",
  shopeeUrl = "https://shopee.co.id/hydromalang",
}: {
  promoBadge?: string;
  shopeeUrl?: string;
}) {
  return (
    <section
      id="beranda"
      className="relative overflow-hidden pt-6 pb-8 sm:pt-12 sm:pb-14 lg:pt-16 lg:pb-18 bg-linear-to-b from-sky-50/80 via-white to-white"
    >
      {/* Subtle Water Wave SVG Backdrop */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 220"
        className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-24 sm:h-36 text-sky-100/70"
        preserveAspectRatio="none"
      >
        <path
          fill="currentColor"
          d="M0,128L80,138.7C160,149,320,171,480,165.3C640,160,800,128,960,117.3C1120,107,1280,117,1360,122.7L1440,128L1440,220L1360,220C1280,220,1120,220,960,220C800,220,640,220,480,220C320,220,160,220,80,220L0,220Z"
        />
      </svg>

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-center">
          {/* Left Column */}
          <div className="lg:col-span-7 space-y-4 sm:space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-[11px] sm:text-xs font-semibold">
              <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
              <span className="line-clamp-1">{promoBadge}</span>
            </div>

            <div className="flex items-center gap-4 lg:block">
              <div className="flex-1 space-y-2.5">
                <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 tracking-tight leading-[1.15]">
                  Air Mineral Cleo Asli,{" "}
                  <span className="text-sky-600">Diantar Cepat</span> ke Rumah
                </h1>
                <p className="text-sm sm:text-base lg:text-lg text-slate-600 max-w-xl leading-relaxed">
                  Resmi bersegel pabrik. Antar langsung ke Graha Merjosari Asri via WhatsApp, atau seluruh Malang via Shopee.
                </p>
              </div>

              {/* Compact Mobile Product Thumbnail */}
              <div className="lg:hidden shrink-0 w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-white border border-slate-200/80 p-2 shadow-2xs flex items-center justify-center">
                <img
                  src="https://cdn.hydromalang.com/cleo-galon-19L.webp"
                  alt="Galon Cleo Original Hydro Malang"
                  width={112}
                  height={112}
                  fetchPriority="high"
                  loading="eager"
                  className="w-full h-full object-contain"
                />
              </div>
            </div>

            {/* 3-Item Info Strip */}
            <div className="grid grid-cols-3 gap-2 pt-1">
              <div className="flex flex-col sm:flex-row items-center sm:gap-2 px-2.5 py-2 rounded-xl bg-white border border-slate-200/80 text-center sm:text-left shadow-2xs">
                <svg className="w-4 h-4 text-sky-600 shrink-0 mb-0.5 sm:mb-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span className="text-[11px] sm:text-xs font-bold text-slate-800 leading-tight">Segel Pabrik</span>
              </div>
              <div className="flex flex-col sm:flex-row items-center sm:gap-2 px-2.5 py-2 rounded-xl bg-white border border-slate-200/80 text-center sm:text-left shadow-2xs">
                <svg className="w-4 h-4 text-sky-600 shrink-0 mb-0.5 sm:mb-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span className="text-[11px] sm:text-xs font-bold text-slate-800 leading-tight">10–20 Menit</span>
              </div>
              <div className="flex flex-col sm:flex-row items-center sm:gap-2 px-2.5 py-2 rounded-xl bg-emerald-50/80 border border-emerald-200/80 text-center sm:text-left shadow-2xs">
                <svg className="w-4 h-4 text-emerald-600 shrink-0 mb-0.5 sm:mb-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span className="text-[11px] sm:text-xs font-bold text-emerald-800 leading-tight">Free ≥50rb</span>
              </div>
            </div>

            {/* Primary & Secondary Actions */}
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
              <a
                href="#produk"
                className="inline-flex items-center justify-center gap-1.5 px-4 sm:px-6 py-3 sm:py-3.5 rounded-xl bg-sky-600 hover:bg-sky-500 active:scale-[0.98] text-white font-bold text-xs sm:text-sm shadow-sm transition-all"
              >
                <span>Pilih Produk</span>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                </svg>
              </a>

              <a
                href={shopeeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-4 sm:px-5 py-3 sm:py-3.5 rounded-xl bg-white border border-slate-200 hover:border-orange-300 hover:bg-orange-50/50 active:scale-[0.98] text-slate-700 hover:text-orange-700 font-bold text-xs sm:text-sm transition-all"
              >
                <span>Shopee Luar Area</span>
                <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
              </a>
            </div>
          </div>

          {/* Desktop Right Column Showcase */}
          <div className="hidden lg:block lg:col-span-5">
            <div className="relative rounded-3xl bg-linear-to-br from-sky-50 via-white to-cyan-50/70 border border-sky-200/70 p-8 shadow-sm">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-6 rounded-full bg-radial from-sky-200/45 via-sky-100/15 to-transparent"
              />
              {/* Floating Mini-Badge Top-Left */}
              <div className="absolute -top-3 left-5 inline-flex items-center gap-1.5 rounded-full bg-white border border-sky-200 px-3 py-1.5 shadow-sm text-xs font-bold text-slate-800">
                <span className="h-2 w-2 rounded-full bg-sky-500" />
                <span>100% Segel Pabrik</span>
              </div>
              {/* Floating Mini-Badge Bottom-Right */}
              <div className="absolute -bottom-3 right-5 inline-flex items-center gap-1.5 rounded-full bg-emerald-600 text-white px-3.5 py-1.5 shadow-md text-xs font-bold">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>Antar 10–20 Menit</span>
              </div>
              <div className="relative aspect-square w-full max-w-sm mx-auto flex items-center justify-center">
                <img
                  src="https://cdn.hydromalang.com/cleo-galon-19L.webp"
                  alt="Galon Cleo Original Hydro Malang"
                  width={380}
                  height={380}
                  fetchPriority="high"
                  loading="eager"
                  className="w-full h-full object-contain drop-shadow-md"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
