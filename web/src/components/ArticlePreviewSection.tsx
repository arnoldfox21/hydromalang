import { ARTICLES } from "@/lib/articles";

export default function ArticlePreviewSection() {
  const featured = ARTICLES.slice(0, 3);

  return (
    <section id="artikel" className="py-10 sm:py-16 bg-white border-t border-slate-100">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4 mb-6 sm:mb-8">
          <div className="space-y-1">
            <span className="text-[11px] sm:text-xs font-bold tracking-wider text-sky-600 uppercase">
              Tips &amp; Edukasi
            </span>
            <h2 className="text-xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Artikel Pilihan
            </h2>
          </div>
          <a
            href="/artikel/"
            className="text-xs sm:text-sm font-bold text-sky-600 hover:text-sky-700 hover:underline shrink-0"
          >
            Lihat Semua →
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
          {featured.map((article) => (
            <a
              key={article.slug}
              href={`/artikel/${article.slug}/`}
              className="group rounded-2xl border border-slate-200/90 overflow-hidden bg-white hover:border-sky-300 hover:shadow-md transition-all flex flex-col"
            >
              <div className="aspect-video w-full bg-slate-100 overflow-hidden">
                <img
                  src={article.image}
                  alt={article.imageAlt}
                  width={480}
                  height={270}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between space-y-2">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-500">
                    <span className="text-sky-700 font-bold">{article.category}</span>
                    <span>•</span>
                    <span>{article.readTime}</span>
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 group-hover:text-sky-600 transition-colors leading-snug line-clamp-2">
                    {article.title}
                  </h3>
                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {article.excerpt}
                  </p>
                </div>
                <span className="text-xs font-bold text-sky-600 pt-1 inline-block">
                  Baca artikel →
                </span>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
