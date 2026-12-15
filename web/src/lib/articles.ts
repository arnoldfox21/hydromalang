export interface ArticleSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface Article {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  publishedAt: string;
  readTime: string;
  image: string;
  imageAlt: string;
  sections: ArticleSection[];
}

export const ARTICLES: Article[] = [
  {
    slug: "perbedaan-air-demineral-dan-air-mineral-biasa",
    title:
      "Perbedaan Air Demineral dan Air Mineral Biasa: Mana yang Cocok untuk Keluarga?",
    excerpt:
      "Pahami perbedaan air murni demineral seperti Cleo dengan air mineral biasa dari sisi TDS, rasa, hingga kecocokannya untuk konsumsi harian keluarga.",
    category: "Edukasi Air Minum",
    publishedAt: "2026-12-10",
    readTime: "3 menit baca",
    image: "https://cdn.hydromalang.com/air-demineral.webp",
    imageAlt:
      "Dua gelas air minum jernih di atas meja kayu ruang makan rumah yang terang alami",
    sections: [
      {
        heading: "Apa Itu Air Demineral?",
        paragraphs: [
          "Air demineral adalah air minum yang diproses melalui teknologi filtrasi modern (seperti reverse osmosis dan nano filter) untuk menyaring hampir seluruh kandungan mineral anorganik, logam berat, maupun zat terlarut lainnya.",
          "Salah satu produk air demineral yang paling dikenal di Indonesia adalah Cleo Pure Water, yang memiliki tingkat TDS (Total Dissolved Solids) sangat rendah sehingga rasanya terasa lebih ringan dan bersih.",
        ],
      },
      {
        heading: "Apa Bedanya dengan Air Mineral Biasa?",
        paragraphs: [
          "Air mineral biasa umumnya diambil dari sumber mata air pegunungan dan masih mempertahankan kandungan mineral alami seperti kalsium, magnesium, atau natrium. Di sisi lain, air demineral meminimalkan kandungan padatan terlarut tersebut.",
        ],
        bullets: [
          "Rasa: Air demineral cenderung terasa lebih netral dan ringan di tenggorokan, cocok juga untuk menyeduh teh, kopi, atau membuat susu formula.",
          "TDS Rendah: Padatan terlarut lebih minimal sehingga tidak meninggalkan kerak kapur pada teko pemanas atau dispenser.",
          "Kemurnian Terjaga: Proses nano filter membantu memastikan air bebas dari kontaminan fisik maupun kimia.",
        ],
      },
      {
        heading: "Mana yang Sebaiknya Dipilih untuk Rumah Tangga?",
        paragraphs: [
          "Keduanya aman dikonsumsi sehari-hari selama berasal dari produsen resmi dengan segel pabrik yang utuh. Jika keluarga Anda menyukai air minum yang terasa ringan, tidak berbau, dan tidak meninggalkan kerak pada pemanas air, varian Cleo Air Murni bisa menjadi pilihan yang sangat praktis.",
          "Pastikan juga Anda membeli dari distributor atau agen terpercaya seperti Hydro Malang agar keaslian segel dan tanggal kedaluwarsa selalu terjamin.",
        ],
      },
    ],
  },
  {
    slug: "panduan-memilih-ukuran-galon-cleo-12-8l-15l-19l",
    title:
      "Panduan Memilih Ukuran Galon Cleo (12.8L, 15L, 19L) Sesuai Kebutuhan Rumah",
    excerpt:
      "Bingung memilih galon Cleo 12.8L, 15L, atau 19L? Simak perbandingan kapasitas, bobot, dan kegunaan masing-masing ukuran agar belanja lebih hemat.",
    category: "Tips Belanja",
    publishedAt: "2026-12-11",
    readTime: "3 menit baca",
    image: "https://cdn.hydromalang.com/ukuran-galon.webp",
    imageAlt:
      "Galon air minum tersusun rapi di sudut dapur rumah tangga dengan pencahayaan alami",
    sections: [
      {
        heading: "Kenapa Ukuran Galon Itu Penting?",
        paragraphs: [
          "Setiap rumah tangga memiliki pola konsumsi air yang berbeda. Memilih ukuran galon yang tepat bukan hanya soal harga per liter, tetapi juga kenyamanan saat memindahkan galon dan ruang penyimpanan di dapur.",
        ],
      },
      {
        heading: "Perbandingan Tiga Ukuran Galon Cleo",
        paragraphs: [
          "Di Hydro Malang, tersedia tiga pilihan ukuran galon Cleo resmi bersegel pabrik yang bisa disesuaikan dengan kebutuhan rumah Anda:",
        ],
        bullets: [
          "Cleo 12.8L (Rp 19.000): Bentuk lebih ramping dan bobot lebih ringan. Sangat cocok untuk penghuni kos, pasangan muda, atau lansia yang ingin galon lebih mudah diangkat.",
          "Cleo 15L (Rp 20.000): Ukuran favorit keluarga karena dilengkapi pegangan ergonomis di bagian samping, pas untuk konsumsi harian 3–5 orang.",
          "Cleo 19L + Galon Baru (Rp 50.000): Cocok untuk pelanggan baru yang belum memiliki galon kosong atau ingin menambah stok galon cadangan bebas BPA.",
        ],
      },
      {
        heading: "Tips Hemat Ongkir Saat Pesan",
        paragraphs: [
          "Khusus warga Perumahan Graha Merjosari Asri, Anda bisa menikmati gratis ongkir dengan minimal belanja Rp 50.000. Misalnya, cukup pesan 3 galon Cleo 15L (Rp 60.000) atau 1 paket Cleo 19L + Galon (Rp 50.000) untuk langsung mendapatkan pengantaran gratis ke alamat rumah Anda.",
        ],
      },
    ],
  },
  {
    slug: "cara-menyimpan-galon-air-minum-agar-tetap-higienis",
    title:
      "5 Cara Menyimpan Galon Air Minum di Rumah Agar Tetap Segar dan Higienis",
    excerpt:
      "Penyimpanan galon yang kurang tepat bisa memengaruhi kesegaran air minum. Terapkan 5 langkah sederhana ini di rumah agar kualitas air tetap optimal.",
    category: "Perawatan Rumah",
    publishedAt: "2026-12-12",
    readTime: "3 menit baca",
    image: "https://cdn.hydromalang.com/simpan-galon.webp",
    imageAlt:
      "Dua galon air minum bersegel disimpan di area dapur yang teduh dan bersih",
    sections: [
      {
        heading: "Menjaga Kualitas Air Dimulai dari Penyimpanan",
        paragraphs: [
          "Meski air mineral dalam kemasan sudah diproses secara higienis dan bersegel pabrik, cara penyimpanan di rumah tetap berperan penting menjaga rasa dan kesegarannya hingga tetes terakhir.",
        ],
      },
      {
        heading: "5 Kebiasaan Baik Menyimpan Galon di Rumah",
        paragraphs: [
          "Berikut langkah sederhana yang bisa langsung Anda terapkan di area dapur atau ruang makan:",
        ],
        bullets: [
          "Jauhkan dari sinar matahari langsung: Paparan panas terus-menerus dapat memengaruhi rasa air dan merusak material plastik.",
          "Hindari menaruh galon di dekat bahan kimia: Jangan letakkan galon berdekatan dengan deterjen, pengharum ruangan, atau bensin karena plastik dapat menyerap aroma tajam.",
          "Gunakan alas atau rak bersih: Hindari meletakkan galon di lantai yang lembap atau berdebu agar bagian tutup dan leher galon tetap higienis.",
          "Bersihkan leher galon sebelum dibuka: Lap bagian tutup dan segel dengan tisu bersih atau kain lembap sebelum dipasang ke dispenser atau pompa galon.",
          "Terapkan sistem FIFO (First In, First Out): Jika menyetok lebih dari satu galon, habiskan terlebih dahulu galon yang datang lebih awal.",
        ],
      },
      {
        heading: "Jangan Lupa Cek Segel Saat Barang Tiba",
        paragraphs: [
          "Setiap kali pesanan diantar ke alamat rumah Anda, pastikan tutup segel pabrik masih utuh dan tidak rembes. Seluruh produk Cleo dari Hydro Malang dikirim langsung dalam kondisi segel resmi pabrik.",
        ],
      },
    ],
  },
  {
    slug: "kebutuhan-air-minum-harian-keluarga-di-malang",
    title:
      "Berapa Liter Air Minum yang Dibutuhkan Keluarga Setiap Hari? Ini Cara Hitungnya",
    excerpt:
      "Mengetahui estimasi kebutuhan air minum harian membantu Anda menyetok galon tepat waktu tanpa khawatir kehabisan di tengah minggu.",
    category: "Gaya Hidup Sehat",
    publishedAt: "2026-12-14",
    readTime: "3 menit baca",
    image: "https://cdn.hydromalang.com/kebutuhan-air.webp",
    imageAlt:
      "Teko kaca berisi air minum dan tiga gelas di meja makan keluarga dengan cahaya pagi",
    sections: [
      {
        heading: "Patokan Umum Kebutuhan Air Minum",
        paragraphs: [
          "Secara umum, orang dewasa dianjurkan mengonsumsi sekitar 2 liter air per hari (sekitar 8 gelas), sedangkan anak-anak membutuhkan sekitar 1,2 hingga 1,5 liter per hari tergantung aktivitas dan usia.",
          "Di kota seperti Malang yang udaranya sejuk namun aktivitas tetap padat, rasa haus sering kali kurang terasa sehingga kita perlu menjaga ketersediaan air minum yang mudah dijangkau di rumah.",
        ],
      },
      {
        heading: "Simulasi Kebutuhan Galon Mingguan Keluarga",
        paragraphs: [
          "Untuk memudahkan perencanaan belanja, berikut perkiraan kebutuhan galon Cleo 15L berdasarkan jumlah anggota keluarga:",
        ],
        bullets: [
          "1–2 orang (kos / pasangan): Sekitar 1–2 galon 15L per minggu.",
          "3–4 orang (keluarga kecil): Sekitar 3 galon 15L per minggu (pas untuk minimal belanja Rp 50.000 gratis ongkir di Graha Merjosari Asri).",
          "5–6 orang atau sering menerima tamu: Sekitar 4–5 galon per minggu, bisa ditambah 1 paket Cleo kemasan kecil untuk tamu.",
        ],
      },
      {
        heading: "Stok Terencana, Lebih Praktis",
        paragraphs: [
          "Dengan menghitung kebutuhan mingguan, Anda bisa memesan sekaligus 3–4 galon agar langsung memenuhi syarat gratis ongkir minimal Rp 50.000 (khusus warga Graha Merjosari Asri) dengan estimasi antar cepat 10–20 menit langsung ke alamat rumah.",
        ],
      },
    ],
  },
];

export function getArticleBySlug(slug: string): Article | undefined {
  return ARTICLES.find((a) => a.slug === slug);
}
