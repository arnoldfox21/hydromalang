export default function HowItWorksStrip() {
  const steps = [
    {
      num: "01",
      title: "Pilih Produk Cleo",
      desc: "Tentukan ukuran galon (12.8L, 15L, 19L) atau kemasan kecil sesuai kebutuhan keluarga.",
      svg: (
        <svg viewBox="0 0 64 64" className="w-12 h-12" fill="none" aria-hidden="true">
          <rect x="10" y="10" width="44" height="44" rx="14" className="fill-sky-50" />
          <path
            d="M25 18h14l2 5v21a4 4 0 0 1-4 4H27a4 4 0 0 1-4-4V23l2-5Z"
            className="fill-sky-100 stroke-sky-600"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <rect x="27" y="14" width="10" height="4" rx="1.5" className="fill-sky-600" />
          <path d="M23 30c3-2 6-2 9 0s6 2 9 0" className="stroke-sky-500" strokeWidth="2" strokeLinecap="round" />
          <circle cx="44" cy="44" r="8" className="fill-emerald-500" />
          <path d="M40.8 44h6.4M44 40.8v6.4" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
        </svg>
      ),
    },
    {
      num: "02",
      title: "Kirim Pesanan via WA",
      desc: "Isi blok rumah di Graha Merjosari Asri dan jam antar, lalu kirim ringkasan otomatis ke WhatsApp.",
      svg: (
        <svg viewBox="0 0 64 64" className="w-12 h-12" fill="none" aria-hidden="true">
          <rect x="10" y="10" width="44" height="44" rx="14" className="fill-emerald-50" />
          <rect
            x="20"
            y="14"
            width="24"
            height="36"
            rx="5"
            className="fill-white stroke-emerald-600"
            strokeWidth="2.2"
          />
          <path d="M28 18h8" className="stroke-emerald-300" strokeWidth="2" strokeLinecap="round" />
          <rect x="24" y="23" width="14" height="8" rx="3" className="fill-emerald-500" />
          <path d="M27 27h8" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
          <rect x="26" y="34" width="14" height="7" rx="3" className="fill-sky-100" />
          <circle cx="32" cy="45.5" r="1.5" className="fill-emerald-500" />
        </svg>
      ),
    },
    {
      num: "03",
      title: "Kurir Antar ke Rumah",
      desc: "Pesanan diantar cepat 10–20 menit langsung ke depan rumah Anda (khusus antar barang).",
      svg: (
        <svg viewBox="0 0 64 64" className="w-12 h-12" fill="none" aria-hidden="true">
          <rect x="10" y="10" width="44" height="44" rx="14" className="fill-sky-50" />
          <path
            d="M16 32l16-12 16 12v15a2 2 0 0 1-2 2H18a2 2 0 0 1-2-2V32Z"
            className="fill-white stroke-sky-600"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <rect x="27" y="36" width="10" height="13" rx="1.5" className="fill-sky-100 stroke-sky-600" strokeWidth="2" />
          <circle cx="46" cy="43" r="7" className="fill-emerald-500" />
          <path d="m43 43 2.1 2.1 4-4.2" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ),
    },
  ];

  return (
    <section className="py-8 sm:py-12 bg-slate-50/70 border-y border-slate-100">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-sky-600">
              Alur Pemesanan
            </span>
            <h2 className="mt-1 text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              Pesan Galon Semudah 3 Langkah
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            Praktis tanpa aplikasi tambahan • Bayar COD / QRIS / Transfer
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {steps.map((step) => (
            <div
              key={step.num}
              className="flex items-start gap-4 rounded-2xl bg-white border border-slate-200/80 p-4 sm:p-5 shadow-2xs"
            >
              <div className="shrink-0">{step.svg}</div>
              <div className="min-w-0">
                <div className="text-[11px] font-extrabold text-sky-600 tracking-wider">
                  LANGKAH {step.num}
                </div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 mt-0.5">
                  {step.title}
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {step.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
