import {
  DEFAULT_PRODUCTS,
  DEFAULT_SETTINGS,
  formatRupiah,
} from "@/lib/defaults";
import type { Product, SiteSettings } from "@/lib/types";

export default function Footer({
  products = DEFAULT_PRODUCTS,
  settings = DEFAULT_SETTINGS,
}: {
  products?: Product[];
  settings?: SiteSettings;
}) {
  const shopeeUrl = settings.shopee_url;
  return (
    <footer className="bg-slate-950 text-slate-400 text-sm border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10">
          {/* Brand Info */}
          <div className="lg:col-span-2 space-y-4">
            <a
              href="/#beranda"
              className="inline-flex items-center rounded-xl bg-white px-3 py-1.5 shadow-xs"
            >
              <img
                src="/images/logo/logo-landscape.webp"
                alt="Logo Hydro Malang"
                width={160}
                height={80}
                loading="lazy"
                className="h-10 sm:h-11 w-auto object-contain"
              />
            </a>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed max-w-sm">
              Hydro Malang menyediakan air minum mineral Cleo resmi bersegel pabrik. Pengantaran langsung gratis ongkir min. belanja Rp 50.000 khusus Perumahan Graha Merjosari Asri, serta melayani seluruh wilayah Malang lewat toko Shopee resmi kami.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-2 text-xs font-semibold text-slate-300">
              <span className="px-2.5 py-1 rounded-md bg-slate-900 border border-slate-800">Brand Resmi Cleo</span>
              <span className="px-2.5 py-1 rounded-md bg-slate-900 border border-slate-800">100% Bersegel Pabrik</span>
              <a
                href={shopeeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 rounded-md bg-orange-950/70 border border-orange-700/60 text-orange-400 hover:text-orange-300 transition-colors"
              >
                Shopee Official Store ↗
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div className="space-y-3">
            <h4 className="text-white font-bold text-sm uppercase tracking-wider">
              Navigasi Cepat
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm">
              <li>
                <a href="/#beranda" className="hover:text-cyan-400 transition-colors">
                  Beranda
                </a>
              </li>
              <li>
                <a href="/#produk" className="hover:text-cyan-400 transition-colors">
                  Produk &amp; Harga
                </a>
              </li>
              <li>
                <a href="/#wilayah" className="hover:text-cyan-400 transition-colors">
                  Area Layanan &amp; Pengiriman
                </a>
              </li>
              <li>
                <a href="/#order-section" className="hover:text-cyan-400 transition-colors">
                  Form Pemesanan
                </a>
              </li>
              <li>
                <a href="/artikel/" className="hover:text-cyan-400 transition-colors">
                  Artikel &amp; Tips
                </a>
              </li>
              <li>
                <a href="/tentang-kami/" className="hover:text-cyan-400 transition-colors">
                  Tentang Kami
                </a>
              </li>
              <li>
                <a href="/#faq" className="hover:text-cyan-400 transition-colors">
                  FAQ
                </a>
              </li>
              <li>
                <a href="/bot-wa/" className="hover:text-cyan-400 transition-colors">
                  Layanan Bot WhatsApp
                </a>
              </li>
            </ul>
          </div>

          {/* Products */}
          <div className="space-y-3">
            <h4 className="text-white font-bold text-sm uppercase tracking-wider">
              Daftar Produk
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm">
              {products.map((prod) => (
                <li key={prod.id}>
                  <a href="/#produk" className="hover:text-cyan-400 transition-colors">
                    {prod.name} — {formatRupiah(prod.price)}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact & Hours */}
          <div className="space-y-3">
            <h4 className="text-white font-bold text-sm uppercase tracking-wider">
              Layanan &amp; Pemesanan
            </h4>
            <div className="space-y-2 text-xs leading-relaxed">
              <div>
                <span className="text-slate-200 font-semibold block">Kurir Langsung (Gratis Ongkir Min. Rp 50rb):</span>
                <span className="text-emerald-400 font-bold">Khusus Perumahan Graha Merjosari Asri</span>
              </div>
              <div>
                <span className="text-slate-200 font-semibold block">Pemesanan Luar Graha Merjosari:</span>
                <a
                  href={shopeeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-orange-400 hover:text-orange-300 font-bold underline block"
                >
                  Toko Shopee Official ↗
                </a>
              </div>
              <div>
                <span className="text-slate-200 font-semibold block">Alamat:</span>
                <a
                  href="https://www.google.com/maps/search/?api=1&query=Perumahan+Graha+Merjosari+Asri+Merjosari+Lowokwaru+Malang"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-slate-300 hover:text-cyan-400 transition-colors block"
                >
                  Perumahan Graha Merjosari Asri Kavling A, Cluster Melati, Merjosari, Lowokwaru, Kota Malang ↗
                </a>
              </div>
              <div>
                <span className="text-slate-200 font-semibold block">WhatsApp CS:</span>
                +{settings.wa_number}
              </div>
              <div>
                <span className="text-slate-200 font-semibold block">Jam Operasional:</span>
                {settings.operational_hours}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-12 pt-8 border-t border-slate-900 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            &copy; {new Date().getFullYear()} Hydro Malang. Hak Cipta Dilindungi Undang-Undang.
          </div>
          <div className="flex items-center gap-6">
            <span className="text-slate-400">Agen Resmi Cleo • Graha Merjosari Asri, Malang</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
