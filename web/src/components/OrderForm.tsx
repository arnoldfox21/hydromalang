import { useState } from "react";
import {
  DEFAULT_PRODUCTS,
  FREE_SHIPPING_MIN_ORDER,
  formatRupiah,
} from "@/lib/defaults";
import { calculateProductLine, getDiscountInfo, getPromoInfo } from "@/lib/promo";
import type { Product } from "@/lib/types";
import { useOrderCart } from "./OrderCartContext";

const DELIVERY_SLOTS = [
  { label: "Segera (10–20m)", value: "Hari Ini - Segera (10–20 Menit)" },
  { label: "Pagi (08–11)", value: "Hari Ini - Pagi (08.00–11.00)" },
  { label: "Siang (12–15)", value: "Hari Ini - Siang (12.00–15.00)" },
  { label: "Sore (16–19)", value: "Hari Ini - Sore (16.00–19.00)" },
];

export default function OrderForm({
  products = DEFAULT_PRODUCTS,
  waNumber = "62895702831600",
  shopeeUrl = "https://shopee.co.id/hydromalang",
  deliveryEstimate = "10–20 Menit",
  operationalHours = "Setiap Hari: 07.00 - 21.00 WIB",
}: {
  products?: Product[];
  waNumber?: string;
  shopeeUrl?: string;
  deliveryEstimate?: string;
  operationalHours?: string;
}) {
  const {
    cartEntries,
    totalPrice,
    totalFreeItems,
    totalSavings,
    addItem,
  } = useOrderCart();

  const availableProducts = products.filter((p) => p.in_stock);
  const productOptions =
    availableProducts.length > 0 ? availableProducts : products;

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [deliveryTime, setDeliveryTime] = useState(DELIVERY_SLOTS[0].value);
  const [notes, setNotes] = useState("");
  const [fallbackProductId, setFallbackProductId] = useState(
    productOptions[0]?.id || ""
  );
  const [fallbackQty, setFallbackQty] = useState(3);

  const selectedFallbackProduct =
    productOptions.find((p) => p.id === fallbackProductId) || productOptions[0];

  const fallbackCalc = selectedFallbackProduct
    ? calculateProductLine(selectedFallbackProduct, fallbackQty)
    : null;

  const effectiveTotal =
    cartEntries.length > 0 ? totalPrice : fallbackCalc?.subtotal ?? 0;
  const qualifiesFreeShipping = effectiveTotal >= FREE_SHIPPING_MIN_ORDER;
  const remainingForFreeShipping = Math.max(
    0,
    FREE_SHIPPING_MIN_ORDER - effectiveTotal
  );
  const freeShippingProgress = Math.min(
    100,
    Math.round((effectiveTotal / FREE_SHIPPING_MIN_ORDER) * 100)
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const formatLineNote = (
      freeQty: number,
      totalDelivered: number,
      promoDiscount: number
    ) => {
      if (freeQty > 0) {
        return ` (+ ${freeQty} GRATIS = Total kirim ${totalDelivered})`;
      }
      if (promoDiscount > 0) {
        return ` (Diskon Promo -${formatRupiah(promoDiscount)})`;
      }
      return "";
    };

    const orderLines =
      cartEntries.length > 0
        ? cartEntries
            .map((entry) => {
              const note = formatLineNote(
                entry.freeQty,
                entry.totalDeliveredQty,
                entry.promoDiscount
              );
              return `• ${entry.product.name} x${entry.quantity}${note} = ${formatRupiah(
                entry.subtotal
              )}`;
            })
            .join("\n")
        : selectedFallbackProduct && fallbackCalc
        ? `• ${selectedFallbackProduct.name} x${fallbackQty}${formatLineNote(
            fallbackCalc.freeQty,
            fallbackCalc.totalDeliveredQty,
            fallbackCalc.promoDiscount
          )} = ${formatRupiah(fallbackCalc.subtotal)}`
        : "• Cleo Air 15L x3";

    const computedTotal =
      cartEntries.length > 0
        ? totalPrice
        : fallbackCalc?.subtotal ?? 60000;

    const computedFree =
      cartEntries.length > 0
        ? totalFreeItems
        : fallbackCalc?.freeQty ?? 0;

    const computedSavings =
      cartEntries.length > 0
        ? totalSavings
        : fallbackCalc?.totalSavings ?? 0;

    const isFree = computedTotal >= FREE_SHIPPING_MIN_ORDER;

    const bonusLine =
      computedFree > 0 ? `\n🎁 *Bonus Promo:* +${computedFree} item GRATIS` : "";
    const savingsLine =
      computedSavings > 0
        ? `\n💸 *Total Hemat:* ${formatRupiah(computedSavings)}`
        : "";

    const shippingStatus = isFree
      ? `Gratis Ongkir (Min. ${formatRupiah(FREE_SHIPPING_MIN_ORDER)})`
      : "Menyesuaikan (Konfirmasi via WA)";

    const totalLabel = isFree ? "Total Bayar" : "Subtotal Produk";

    const message = `*PESANAN BARU - HYDRO MALANG*
----------------------------------
📍 *Wilayah:* Graha Merjosari Asri
🚚 *Ongkir:* ${shippingStatus}
👤 *Nama:* ${name || "-"}
📱 *No WA:* ${phone || "-"}
🏠 *Alamat / Blok:* ${address || "-"}
⏰ *Waktu Antar:* ${deliveryTime}

📦 *Detail Pesanan:*
${orderLines}${bonusLine}${savingsLine}

💰 *${totalLabel}:* ${formatRupiah(computedTotal)}
📝 *Catatan:* ${notes || "-"}
----------------------------------
Mohon konfirmasi pengantaran. Terima kasih!`;

    const encoded = encodeURIComponent(message);
    window.open(`https://wa.me/${waNumber}?text=${encoded}`, "_blank");
  };

  return (
    <section
      id="order-section"
      className="py-12 sm:py-18 bg-slate-900 text-white"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left Column: Summary & Info */}
          <div className="lg:col-span-5 space-y-4 sm:space-y-5">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">
                Checkout Cepat
              </span>
              <h2 className="mt-1.5 text-2xl sm:text-3xl font-extrabold tracking-tight">
                Kirim Pesanan ke WhatsApp
              </h2>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                Lengkapi alamat pengantaran di bawah ini. Pesanan otomatis tersusun rapi dan langsung terhubung ke WhatsApp kami.
              </p>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-slate-800/70 border border-slate-700/80 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">WhatsApp CS</span>
                <span className="font-bold text-white">
                  {waNumber.replace(/^62/, "0")}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Gratis Ongkir (GMA)</span>
                <span className="font-bold text-emerald-400">
                  Min. Belanja {formatRupiah(FREE_SHIPPING_MIN_ORDER)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Estimasi Sampai (GMA)</span>
                <span className="font-bold text-white">{deliveryEstimate}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Jam Operasional</span>
                <span className="font-bold text-white">{operationalHours}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Pembayaran</span>
                <span className="font-bold text-white">COD / QRIS / Transfer</span>
              </div>
            </div>
          </div>

          {/* Right Column: Order Form Card */}
          <div className="lg:col-span-7">
            <div className="bg-white text-slate-900 rounded-2xl p-4 sm:p-7 shadow-xl space-y-5">
              {/* Subtle Area Notice */}
              <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-600 font-medium">
                  Pengantaran langsung khusus{" "}
                  <strong className="text-slate-900">Graha Merjosari Asri</strong>
                </span>
                <a
                  href={shopeeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-orange-600 hover:text-orange-700 hover:underline shrink-0"
                >
                  Luar area? Pesan via Shopee ↗
                </a>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                {/* Order Items Summary */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold text-slate-700">
                      1. Ringkasan Produk
                    </label>
                    <a
                      href="#produk"
                      className="text-xs font-semibold text-sky-600 hover:underline"
                    >
                      + Tambah varian lain
                    </a>
                  </div>

                  {cartEntries.length > 0 ? (
                    <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                      {cartEntries.map((entry) => {
                        const disc = getDiscountInfo(
                          entry.product.price,
                          entry.product.original_price
                        );
                        const promo = getPromoInfo(
                          entry.product,
                          entry.quantity
                        );
                        return (
                          <div
                            key={entry.product.id}
                            className="p-3 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                                {entry.product.name}
                              </div>
                              <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-1.5">
                                <span>
                                  {formatRupiah(entry.product.price)}{" "}
                                  {entry.product.unit}
                                </span>
                                {disc.hasDiscount && (
                                  <span className="line-through text-slate-400">
                                    {formatRupiah(disc.originalPrice)}
                                  </span>
                                )}
                                {entry.freeQty > 0 && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 font-bold text-[10px]">
                                    +{entry.freeQty} Gratis (Kirim{" "}
                                    {entry.totalDeliveredQty})
                                  </span>
                                )}
                                {entry.promoDiscount > 0 && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 font-bold text-[10px]">
                                    Diskon -{formatRupiah(entry.promoDiscount)}
                                  </span>
                                )}
                                {promo.hasPromo &&
                                  entry.freeQty === 0 &&
                                  entry.promoDiscount === 0 && (
                                    <span className="text-emerald-600 font-semibold text-[10px]">
                                      • Tambah {promo.remainingForNextFree} lagi{" "}
                                      {promo.promoType === "discount_amount"
                                        ? `diskon ${formatRupiah(promo.discountPerSet)}`
                                        : `gratis ${promo.freePerSet}`}
                                    </span>
                                  )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => addItem(entry.product.id, -1)}
                                className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-700 font-bold text-sm cursor-pointer"
                              >
                                −
                              </button>
                              <span className="w-6 text-center text-xs sm:text-sm font-extrabold">
                                {entry.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => addItem(entry.product.id, 1)}
                                className="w-8 h-8 rounded-lg bg-sky-600 hover:bg-sky-500 active:scale-95 text-white font-bold text-sm cursor-pointer"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        );
                      })}
                      <div className="p-3 bg-slate-50 space-y-1">
                        {totalFreeItems > 0 && (
                          <div className="flex items-center justify-between text-xs font-bold text-emerald-700">
                            <span>Bonus Promo Gratis</span>
                            <span>+{totalFreeItems} item</span>
                          </div>
                        )}
                        {totalSavings > 0 && (
                          <div className="flex items-center justify-between text-xs font-bold text-rose-600">
                            <span>Total Hemat</span>
                            <span>{formatRupiah(totalSavings)}</span>
                          </div>
                        )}
                        <div className="flex items-center justify-between text-xs font-extrabold">
                          <span className="text-slate-600">
                            {qualifiesFreeShipping
                              ? "Total (Gratis Ongkir)"
                              : "Subtotal Produk (Belum termasuk ongkir)"}
                          </span>
                          <span
                            className={`text-base ${
                              qualifiesFreeShipping
                                ? "text-emerald-600"
                                : "text-slate-900"
                            }`}
                          >
                            {formatRupiah(totalPrice)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <select
                          value={fallbackProductId}
                          onChange={(e) => setFallbackProductId(e.target.value)}
                          className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-slate-200 text-base sm:text-sm font-semibold text-slate-800 bg-white focus:outline-hidden focus:border-sky-500"
                        >
                          {productOptions.map((p) => {
                            const pPromo = getPromoInfo(p, 0);
                            return (
                              <option key={p.id} value={p.id}>
                                {p.name} — {formatRupiah(p.price)}
                                {pPromo.hasPromo ? ` (${pPromo.label})` : ""}
                              </option>
                            );
                          })}
                        </select>
                        <div className="flex items-center justify-between px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50">
                          <button
                            type="button"
                            onClick={() =>
                              setFallbackQty((q) => Math.max(1, q - 1))
                            }
                            className="w-8 h-8 rounded-lg bg-white border border-slate-200 font-bold text-sm cursor-pointer"
                          >
                            −
                          </button>
                          <span className="text-sm font-extrabold">
                            {fallbackQty}
                          </span>
                          <button
                            type="button"
                            onClick={() => setFallbackQty((q) => q + 1)}
                            className="w-8 h-8 rounded-lg bg-sky-600 text-white font-bold text-sm cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>
                      {fallbackCalc && (
                        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
                          <span className="text-slate-600 font-semibold">
                            {qualifiesFreeShipping ? "Total:" : "Subtotal:"}{" "}
                            <strong className="text-slate-900">
                              {formatRupiah(fallbackCalc.subtotal)}
                            </strong>
                            {fallbackCalc.freeQty > 0 && (
                              <span className="ml-1.5 text-emerald-700 font-bold">
                                (+{fallbackCalc.freeQty} Gratis • Kirim{" "}
                                {fallbackCalc.totalDeliveredQty})
                              </span>
                            )}
                            {fallbackCalc.promoDiscount > 0 && (
                              <span className="ml-1.5 text-emerald-700 font-bold">
                                (Hemat -{formatRupiah(fallbackCalc.promoDiscount)})
                              </span>
                            )}
                          </span>
                          {fallbackCalc.promo.hasPromo &&
                            fallbackCalc.freeQty === 0 &&
                            fallbackCalc.promoDiscount === 0 && (
                              <span className="text-[11px] font-semibold text-emerald-700">
                                Tambah {fallbackCalc.promo.remainingForNextFree}{" "}
                                lagi untuk{" "}
                                {fallbackCalc.promo.promoType ===
                                "discount_amount"
                                  ? `diskon ${formatRupiah(fallbackCalc.promo.discountPerSet)}`
                                  : `gratis ${fallbackCalc.promo.freePerSet}`}
                              </span>
                            )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Shipping Status Banner */}
                  {qualifiesFreeShipping ? (
                    <div className="mt-2.5 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                      <svg
                        className="w-4 h-4 text-emerald-600 shrink-0"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2.5}
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                      <span>
                        Gratis Ongkir tercapai (Min. belanja{" "}
                        {formatRupiah(FREE_SHIPPING_MIN_ORDER)})
                      </span>
                    </div>
                  ) : (
                    <div className="mt-2.5 px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                          Tambah{" "}
                          <strong>{formatRupiah(remainingForFreeShipping)}</strong>{" "}
                          lagi untuk <strong>Gratis Ongkir</strong> (Min.{" "}
                          {formatRupiah(FREE_SHIPPING_MIN_ORDER)}).
                        </span>
                        <a
                          href="#produk"
                          className="font-bold text-amber-800 underline shrink-0"
                        >
                          + Tambah
                        </a>
                      </div>
                      <div className="w-full h-1.5 bg-amber-200/70 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-amber-500 rounded-full transition-all duration-300"
                          style={{ width: `${freeShippingProgress}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Delivery Details */}
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-slate-700">
                    2. Data Pengantaran
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      autoComplete="name"
                      placeholder="Nama Anda *"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base sm:text-sm focus:outline-hidden focus:border-sky-500"
                    />
                    <input
                      type="tel"
                      required
                      autoComplete="tel"
                      inputMode="tel"
                      placeholder="No. WhatsApp *"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base sm:text-sm focus:outline-hidden focus:border-sky-500"
                    />
                  </div>
                  <input
                    type="text"
                    required
                    placeholder="Blok & Nomor Rumah (Contoh: Cluster Melati B-12) *"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base sm:text-sm focus:outline-hidden focus:border-sky-500"
                  />

                  {/* Quick-tap Delivery Time Pills */}
                  <div>
                    <span className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                      Pilih Waktu Antar:
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {DELIVERY_SLOTS.map((slot) => (
                        <button
                          key={slot.value}
                          type="button"
                          onClick={() => setDeliveryTime(slot.value)}
                          className={`px-2.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                            deliveryTime === slot.value
                              ? "bg-sky-600 text-white border-sky-600 shadow-2xs"
                              : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                          }`}
                        >
                          {slot.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <input
                    type="text"
                    placeholder="Catatan (opsional, mis. tukar galon)"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base sm:text-sm focus:outline-hidden focus:border-sky-500"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3.5 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] text-white font-bold text-sm sm:text-base shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Kirim Pesanan via WhatsApp</span>
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2.5}
                      d="M14 5l7 7m0 0l-7 7m7-7H3"
                    />
                  </svg>
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
