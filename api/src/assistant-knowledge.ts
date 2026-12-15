import { FREE_SHIPPING_MIN_ORDER } from "./defaults.js";
import type { Product, SiteData } from "./types.js";

export interface HydroDoc {
  id: string;
  title: string;
  url: string;
  keywords: readonly string[];
  pageTags?: readonly string[];
  text: string;
}

export const ALLOWED_HYDRO_LINKS = new Set<string>([
  "/#produk",
  "/#order-section",
  "/#wilayah",
  "/#faq",
  "/tentang-kami/",
  "/artikel/",
  "/artikel/perbedaan-air-demineral-dan-air-mineral-biasa",
  "/artikel/panduan-memilih-ukuran-galon-cleo-12-8l-15l-19l",
  "/artikel/cara-menyimpan-galon-air-minum-agar-tetap-higienis",
  "/artikel/kebutuhan-air-minum-harian-keluarga-di-malang",
]);

export function normalizeHydroText(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function formatRupiah(amount: number): string {
  return `Rp ${amount.toLocaleString("id-ID")}`;
}

function describePromo(product: Product): string {
  const buyQty = product.promo_buy_qty || 0;
  if (buyQty <= 0) return "";
  if (product.promo_type === "discount_amount" && (product.promo_discount_amount || 0) > 0) {
    return ` Promo: beli ${buyQty} diskon ${formatRupiah(product.promo_discount_amount || 0)}.`;
  }
  if ((product.promo_free_qty || 0) > 0) {
    return ` Promo: beli ${buyQty} gratis ${product.promo_free_qty}.`;
  }
  return "";
}

export function buildHydroDocs(siteData: SiteData): HydroDoc[] {
  const { products, brands, settings, coverageAreas, faqs } = siteData;

  const productSummaries = products.map((p) => {
    const stock = p.in_stock ? "Tersedia" : "Stok habis";
    const promo = describePromo(p);
    return `${p.name} (${formatRupiah(p.price)} ${p.unit}, ${stock})${promo}`;
  });

  const comingSoonBrands = brands
    .filter((b) => !b.available)
    .map((b) => b.name)
    .join(", ");

  const docs: HydroDoc[] = [
    {
      id: "doc-products",
      title: "Katalog Produk & Harga Cleo Resmi",
      url: "/#produk",
      keywords: [
        "produk",
        "harga",
        "cleo",
        "galon",
        "12",
        "12.8",
        "15",
        "19",
        "kecil",
        "220ml",
        "stok",
        "tersedia",
        "promo",
        "diskon",
        "katalog",
        "ukuran",
        "merek",
        "aqua",
        "club",
        "minerale",
      ],
      pageTags: ["beranda", "/"],
      text: `Hydro Malang menyediakan air murni demineral Cleo resmi bersegel pabrik: ${productSummaries.join("; ")}.${comingSoonBrands ? ` Merek lain (${comingSoonBrands}) berstatus Segera Hadir.` : ""}`,
    },
    {
      id: "doc-delivery-policy",
      title: "Pengiriman, Gratis Ongkir & Kebijakan Antar Barang",
      url: "/#wilayah",
      keywords: [
        "ongkir",
        "gratis",
        "kirim",
        "antar",
        "kurir",
        "estimasi",
        "cepat",
        "minimal",
        "belanja",
        "50000",
        "50rb",
        "jam",
        "operasional",
        "buka",
        "tutup",
        "dispenser",
        "pasang",
        "instalasi",
        "merjosari",
        "gma",
        "graha",
      ],
      pageTags: ["beranda", "/"],
      text: `Gratis ongkir khusus area ${settings.free_shipping_area} dengan minimal pembelian ${formatRupiah(FREE_SHIPPING_MIN_ORDER)}. Estimasi pengantaran ${settings.delivery_estimate}, jam operasional ${settings.operational_hours}. Penting: layanan Hydro Malang hanya antar barang sampai rumah (tidak melayani pemasangan ke dispenser).`,
    },
    {
      id: "doc-order",
      title: "Cara Pemesanan via Website (WhatsApp) & Shopee",
      url: "/#order-section",
      keywords: [
        "pesan",
        "order",
        "beli",
        "cara",
        "form",
        "whatsapp",
        "wa",
        "shopee",
        "bayar",
        "pembayaran",
        "checkout",
        "keranjang",
        "cod",
        "transfer",
      ],
      pageTags: ["beranda", "/"],
      text: `Pemesanan mudah lewat form pesan di website (/#order-section): pilih jumlah produk, isi nama, blok/nomor rumah di Graha Merjosari Asri, dan jam antar, lalu klik Kirim Pesanan ke WhatsApp (${settings.wa_number}). Alternatif tersedia di Shopee resmi (${settings.shopee_url}).`,
    },
    {
      id: "doc-coverage",
      title: "Area Layanan Hydro Malang",
      url: "/#wilayah",
      keywords: [
        "wilayah",
        "area",
        "cakupan",
        "lokasi",
        "alamat",
        "merjosari",
        "graha",
        "gma",
        "lowokwaru",
        "malang",
        "blok",
      ],
      pageTags: ["beranda", "/"],
      text: coverageAreas
        .map(
          (area) =>
            `${area.name} (${area.status}${area.estimate ? `, estimasi ${area.estimate}` : ""}): ${area.note}${area.sub_areas.length ? ` Cakupan: ${area.sub_areas.join(", ")}.` : ""}`
        )
        .join(" | "),
    },
    {
      id: "doc-about-address",
      title: "Tentang Kami & Alamat Lokasi Hydro Malang",
      url: "/tentang-kami/",
      keywords: [
        "tentang",
        "profil",
        "alamat",
        "lokasi",
        "dimana",
        "mana",
        "kavling",
        "cluster",
        "melati",
        "lowokwaru",
        "maps",
        "kontak",
      ],
      pageTags: ["tentang-kami", "/tentang-kami"],
      text: `Hydro Malang berlokasi di Perumahan Graha Merjosari Asri Kavling A, Cluster Melati, Merjosari, Lowokwaru, Kota Malang. Jam operasional ${settings.operational_hours}, WhatsApp resmi +${settings.wa_number}.`,
    },
    ...faqs.map((faq, idx) => ({
      id: `doc-faq-${idx + 1}`,
      title: faq.question,
      url: "/#faq",
      keywords: normalizeHydroText(`${faq.question} ${faq.answer}`)
        .split(" ")
        .filter((w) => w.length >= 3),
      pageTags: ["beranda", "/"],
      text: faq.answer,
    })),
    {
      id: "doc-artikel-index",
      title: "Artikel Edukasi Air Minum Hydro Malang",
      url: "/artikel/",
      keywords: ["artikel", "edukasi", "baca", "tips", "panduan", "blog"],
      pageTags: ["artikel", "/artikel"],
      text: "Hydro Malang menyediakan artikel panduan seputar air demineral vs air mineral biasa, memilih ukuran galon Cleo (12.8L, 15L, 19L), cara menyimpan galon agar tetap higienis, dan kebutuhan air minum harian keluarga.",
    },
    {
      id: "doc-artikel-demineral",
      title: "Perbedaan Air Demineral dan Air Mineral Biasa",
      url: "/artikel/perbedaan-air-demineral-dan-air-mineral-biasa",
      keywords: ["demineral", "mineral", "perbedaan", "tds", "murni", "cleo", "rasa"],
      pageTags: ["artikel", "/artikel"],
      text: "Membahas perbedaan proses penyaringan nano filter pada air murni demineral Cleo dibandingkan air mineral biasa, termasuk kandungan mineral anorganik dan rasa segarnya.",
    },
    {
      id: "doc-artikel-ukuran",
      title: "Panduan Memilih Ukuran Galon Cleo 12.8L, 15L, dan 19L",
      url: "/artikel/panduan-memilih-ukuran-galon-cleo-12-8l-15l-19l",
      keywords: ["ukuran", "12", "12.8", "15", "19", "liter", "pilih", "galon", "ringan"],
      pageTags: ["artikel", "/artikel"],
      text: "Panduan memilih varian galon Cleo 12.8L (slim & ringan), 15L (pas untuk rumah tangga kecil/menengah), dan 19L (stok keluarga besar) sesuai kebutuhan rumah.",
    },
    {
      id: "doc-artikel-simpan",
      title: "Cara Menyimpan Galon Air Minum Agar Tetap Higienis",
      url: "/artikel/cara-menyimpan-galon-air-minum-agar-tetap-higienis",
      keywords: ["simpan", "menyimpan", "higienis", "matahari", "segel", "tutup", "bersih"],
      pageTags: ["artikel", "/artikel"],
      text: "Tips menyimpan galon di tempat sejuk dan teduh, jauh dari sinar matahari langsung dan bahan berbau tajam, serta menjaga kebersihan tutup sebelum digunakan.",
    },
    {
      id: "doc-artikel-kebutuhan",
      title: "Kebutuhan Air Minum Harian Keluarga di Malang",
      url: "/artikel/kebutuhan-air-minum-harian-keluarga-di-malang",
      keywords: ["kebutuhan", "harian", "keluarga", "liter", "minum", "berapa", "stok"],
      pageTags: ["artikel", "/artikel"],
      text: "Cara menghitung kebutuhan air minum harian anggota keluarga dan memperkirakan stok galon Cleo mingguan agar tidak kehabisan di rumah.",
    },
  ];

  return docs;
}

export function retrieveHydroDocs(
  normalizedQuestion: string,
  pageContext: string,
  siteData: SiteData,
  limit = 5
): HydroDoc[] {
  const docs = buildHydroDocs(siteData);
  const tokens = new Set(
    normalizedQuestion.split(" ").filter((t) => t.length >= 2)
  );

  const scored = docs.map((doc) => {
    let score = 0;
    const normalizedTitle = normalizeHydroText(doc.title);
    const normalizedText = normalizeHydroText(doc.text);

    for (const kw of doc.keywords) {
      const nkw = normalizeHydroText(kw);
      if (!nkw) continue;
      if (normalizedQuestion.includes(nkw)) {
        score += 4;
      } else if (tokens.has(nkw)) {
        score += 3;
      }
    }

    for (const token of tokens) {
      if (normalizedTitle.includes(token)) score += 2;
      if (normalizedText.includes(token)) score += 1;
    }

    if (doc.pageTags?.some((tag) => pageContext.includes(tag))) {
      score += 1;
    }

    return { doc, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, limit).map((s) => s.doc);
  return top.length > 0 ? top : docs.slice(0, limit);
}

export function sanitizeHydroLinks(
  rawLinks: readonly string[],
  fallbackLinks: readonly string[]
): string[] {
  const result: string[] = [];
  const pushValid = (href: string) => {
    const clean = href.trim();
    if (!clean || !ALLOWED_HYDRO_LINKS.has(clean) || result.includes(clean)) {
      return;
    }
    result.push(clean);
  };

  for (const link of rawLinks) {
    pushValid(link);
    if (result.length >= 3) return result;
  }
  for (const link of fallbackLinks) {
    pushValid(link);
    if (result.length >= 3) return result;
  }
  return result.length > 0 ? result : ["/#produk", "/#order-section"];
}
