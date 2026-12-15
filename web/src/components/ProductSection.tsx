import { resolveImageUrl } from "@/lib/api";
import {
  DEFAULT_PRODUCTS,
  FREE_SHIPPING_MIN_ORDER,
  formatRupiah,
} from "@/lib/defaults";
import { getDiscountInfo, getPromoInfo } from "@/lib/promo";
import type { Product } from "@/lib/types";
import { useOrderCart } from "./OrderCartContext";

const DEFAULT_SHOPEE_URL = "https://shopee.co.id/hydromalang";

export default function ProductSection({
  products = DEFAULT_PRODUCTS,
  shopeeUrl = DEFAULT_SHOPEE_URL,
}: {
  products?: Product[];
  shopeeUrl?: string;
}) {
  const {
    items,
    addItem,
    totalItems,
    totalPrice,
    isFreeShipping,
    amountToFreeShipping,
  } = useOrderCart();

  return (
    <section
      id="produk"
      className="py-10 sm:py-16 bg-slate-50/70 border-y border-slate-100"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Clean Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6 sm:mb-8">
          <div className="space-y-1">
            <span className="text-[11px] sm:text-xs font-bold tracking-wider text-sky-600 uppercase">
              Katalog Produk &amp; Harga Resmi
            </span>
            <h2 className="text-xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Pilih Produk Cleo
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Gratis ongkir area Graha Merjosari Asri minimal belanja{" "}
              <strong className="text-slate-800">
                {formatRupiah(FREE_SHIPPING_MIN_ORDER)}
              </strong>
              .
            </p>
          </div>

          {totalItems > 0 && (
            <div
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border self-start sm:self-auto ${
                isFreeShipping
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-amber-50 border-amber-200 text-amber-900"
              }`}
            >
              {isFreeShipping
                ? `✓ Gratis Ongkir tercapai (${formatRupiah(totalPrice)})`
                : `Tambah ${formatRupiah(amountToFreeShipping)} lagi untuk Gratis Ongkir`}
            </div>
          )}
        </div>

        {/* 2-Column Mobile / 4-Column Desktop Products Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
          {products.map((prod) => {
            const qty = items[prod.id] || 0;
            const discount = getDiscountInfo(prod.price, prod.original_price);
            const promo = getPromoInfo(prod, qty);

            return (
              <div
                key={prod.id}
                className={`group relative bg-white rounded-2xl p-3 sm:p-5 border transition-all duration-200 flex flex-col justify-between ${
                  qty > 0
                    ? "border-emerald-500 ring-2 ring-emerald-500/15 shadow-md"
                    : prod.popular
                    ? "border-sky-300 shadow-sm"
                    : "border-slate-200/90 hover:border-sky-300 hover:shadow-md"
                }`}
              >
                {/* Floating Badges */}
                {(prod.popular || promo.hasPromo) && (
                  <div className="absolute -top-2.5 left-3 sm:left-4 flex flex-wrap items-center gap-1 z-10">
                    {prod.popular && (
                      <span className="bg-sky-600 text-white text-[9px] sm:text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                        Terlaris
                      </span>
                    )}
                    {promo.hasPromo && (
                      <span className="bg-emerald-600 text-white text-[9px] sm:text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                        {promo.label}
                      </span>
                    )}
                  </div>
                )}

                <div>
                  {/* Product Image */}
                  <div className="w-full h-28 sm:h-40 mb-3 flex items-center justify-center p-2 bg-slate-50/70 rounded-xl overflow-hidden">
                    <img
                      src={resolveImageUrl(prod.image)}
                      alt={prod.name}
                      width={200}
                      height={160}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>

                  {/* Product Name & Short Variant Label */}
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-snug line-clamp-2">
                    {prod.name}
                  </h3>
                  {prod.badge && (
                    <p className="text-[11px] font-medium text-slate-500 mt-0.5 line-clamp-1">
                      {prod.badge.replace(/^Cleo\s*•\s*/i, "")}
                    </p>
                  )}

                  {/* Price */}
                  <div className="mt-1.5 flex items-start justify-between gap-1">
                    <div>
                      {discount.hasDiscount && (
                        <div className="flex items-center gap-1 mb-0.5">
                          <span className="text-[11px] text-slate-400 line-through font-medium">
                            {formatRupiah(discount.originalPrice)}
                          </span>
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-rose-50 text-rose-600">
                            -{discount.discountPercent}%
                          </span>
                        </div>
                      )}
                      <div className="flex flex-wrap items-baseline gap-1">
                        <span className="text-base sm:text-xl font-extrabold text-slate-900">
                          {formatRupiah(prod.price)}
                        </span>
                        <span className="text-[11px] sm:text-xs text-slate-500 font-medium">
                          {prod.unit}
                        </span>
                      </div>
                    </div>
                    {!prod.in_stock && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-rose-50 text-rose-600">
                        Habis
                      </span>
                    )}
                  </div>
                </div>

                {/* Action Footer */}
                <div className="mt-3 sm:mt-4 pt-2.5 sm:pt-3 border-t border-slate-100">
                  {!prod.in_stock ? (
                    <div className="w-full min-h-[40px] py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center bg-slate-100 text-slate-400 cursor-not-allowed">
                      Stok Kosong
                    </div>
                  ) : qty === 0 ? (
                    <button
                      type="button"
                      onClick={() => addItem(prod.id, 1)}
                      className="w-full min-h-[40px] py-2 px-3 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1 bg-sky-600 hover:bg-sky-500 active:scale-[0.97] text-white transition-all cursor-pointer"
                    >
                      <svg
                        className="w-4 h-4 shrink-0"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2.5}
                          d="M12 4v16m8-8H4"
                        />
                      </svg>
                      <span>Tambah</span>
                    </button>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-1 bg-emerald-50 border border-emerald-200 rounded-xl p-1 min-h-[40px]">
                        <button
                          type="button"
                          onClick={() => addItem(prod.id, -1)}
                          aria-label={`Kurangi ${prod.name}`}
                          className="w-8 h-8 rounded-lg bg-white text-slate-700 hover:bg-slate-100 active:scale-95 font-bold flex items-center justify-center shadow-2xs cursor-pointer"
                        >
                          −
                        </button>
                        <span className="text-xs sm:text-sm font-extrabold text-emerald-800">
                          {qty}
                          {promo.freeQty > 0 ? ` (+${promo.freeQty})` : ""}
                        </span>
                        <button
                          type="button"
                          onClick={() => addItem(prod.id, 1)}
                          aria-label={`Tambah ${prod.name}`}
                          className="w-8 h-8 rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 active:scale-95 font-bold flex items-center justify-center shadow-2xs cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                      {promo.hasPromo && (
                        <p className="text-[10px] sm:text-[11px] text-center font-semibold text-emerald-700 leading-tight">
                          {promo.promoType === "discount_amount"
                            ? promo.promoDiscount > 0
                              ? `Hemat -${formatRupiah(promo.promoDiscount)}`
                              : `+${promo.remainingForNextFree} lagi diskon ${formatRupiah(promo.discountPerSet)}`
                            : promo.freeQty > 0
                            ? `Bonus +${promo.freeQty} gratis`
                            : `+${promo.remainingForNextFree} lagi gratis ${promo.freePerSet}`}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Slim Outside-Area Shopee Banner */}
        <div className="mt-6 sm:mt-8 px-4 py-3 rounded-2xl bg-orange-50/80 border border-orange-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <p className="text-xs sm:text-sm font-semibold text-slate-700">
            Berada di luar Graha Merjosari Asri? Pesan mudah untuk seluruh area Malang.
          </p>
          <a
            href={shopeeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 active:scale-[0.98] text-white font-bold text-xs transition-all shrink-0"
          >
            <span>Pesan via Toko Shopee</span>
            <svg
              className="w-3.5 h-3.5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
              />
            </svg>
          </a>
        </div>
      </div>
    </section>
  );
}
