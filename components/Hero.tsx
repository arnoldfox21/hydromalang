import Image from "next/image";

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
      className="relative overflow-hidden pt-10 pb-14 lg:pt-16 lg:pb-20 bg-linear-to-b from-sky-50/70 via-white to-white"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Column: Simple Value Prop & Clear Actions */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-xs font-semibold">
              <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
              <span>{promoBadge}</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight leading-[1.15]">
              Air Mineral Cleo Asli,{" "}
              <span className="text-sky-600">Diantar Cepat</span> ke Rumah
            </h1>

            <p className="text-base sm:text-lg text-slate-600 max-w-xl leading-relaxed">
              Pesan air minum resmi bersegel pabrik tanpa ribet. Pengantaran langsung khusus Graha Merjosari Asri (via WhatsApp) dan seluruh Malang via Shopee.
            </p>

            {/* 3-Item Info Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200/80 shadow-2xs">
                <svg className="w-4 h-4 text-sky-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span className="text-xs font-bold text-slate-800">100% Segel Pabrik</span>
              </div>
              <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200/80 shadow-2xs">
                <svg className="w-4 h-4 text-sky-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span className="text-xs font-bold text-slate-800">Antar 10–20 Menit (GMA)</span>
              </div>
              <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 shadow-2xs">
                <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span className="text-xs font-bold text-emerald-800">Gratis Ongkir Min. Rp 50rb</span>
              </div>
            </div>

            {/* Primary & Secondary Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#produk"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-sm shadow-sm transition-colors"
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
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-white border border-slate-200 hover:border-orange-300 hover:bg-orange-50/50 text-slate-700 hover:text-orange-700 font-bold text-sm transition-colors"
              >
                <span>Order Luar Area (Shopee)</span>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
              </a>
            </div>
          </div>

          {/* Right Column: Clean Product Showcase */}
          <div className="lg:col-span-5">
            <div className="relative rounded-3xl bg-slate-50 border border-slate-200/80 p-6 sm:p-8">
              <div className="relative aspect-square w-full max-w-sm mx-auto">
                <Image
                  src="/images/products/cleo-galon-19L.png"
                  alt="Galon Cleo Original Hydro Malang"
                  fill
                  sizes="(max-width: 1024px) 90vw, 400px"
                  className="object-contain drop-shadow-md"
                  priority
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
