"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { FREE_SHIPPING_MIN_ORDER, formatRupiah } from "@/lib/defaults";
import { calculateProductLine } from "@/lib/promo";
import type { Product } from "@/lib/types";

export type DeliveryArea = "graha_merjosari_asri" | "other";

export interface CartEntry {
  product: Product;
  quantity: number;
  freeQty: number;
  promoDiscount: number;
  totalDeliveredQty: number;
  subtotal: number;
  discountSavings: number;
  promoSavings: number;
  totalSavings: number;
}

interface OrderCartContextValue {
  items: Record<string, number>;
  cartEntries: CartEntry[];
  totalItems: number;
  totalFreeItems: number;
  totalDeliveredItems: number;
  totalPrice: number;
  totalSavings: number;
  isFreeShipping: boolean;
  amountToFreeShipping: number;
  orderSectionVisible: boolean;
  deliveryArea: DeliveryArea;
  setDeliveryArea: (area: DeliveryArea) => void;
  addItem: (productId: string, delta?: number) => void;
  setItemQty: (productId: string, qty: number) => void;
  clearCart: () => void;
}

const OrderCartContext = createContext<OrderCartContextValue | null>(null);

export function useOrderCart() {
  const ctx = useContext(OrderCartContext);
  if (!ctx) {
    throw new Error("useOrderCart must be used within OrderCartProvider");
  }
  return ctx;
}

/**
 * Provides shared multi-product cart state and delivery-area selection across
 * Hero, ProductSection, WaterCalculator, and OrderForm.
 */
export function OrderCartProvider({
  products,
  children,
}: {
  products: Product[];
  children: ReactNode;
}) {
  const [items, setItems] = useState<Record<string, number>>({});
  const [deliveryArea, setDeliveryArea] =
    useState<DeliveryArea>("graha_merjosari_asri");
  const [orderSectionVisible, setOrderSectionVisible] = useState(false);

  useEffect(() => {
    const target = document.getElementById("order-section");
    if (!target || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      ([entry]) => setOrderSectionVisible(entry.isIntersecting),
      { threshold: 0.15 }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  const addItem = (productId: string, delta = 1) => {
    setItems((prev) => {
      const nextQty = Math.max(0, (prev[productId] || 0) + delta);
      if (nextQty === 0) {
        const rest = { ...prev };
        delete rest[productId];
        return rest;
      }
      return { ...prev, [productId]: nextQty };
    });
  };

  const setItemQty = (productId: string, qty: number) => {
    setItems((prev) => {
      const nextQty = Math.max(0, qty);
      if (nextQty === 0) {
        const rest = { ...prev };
        delete rest[productId];
        return rest;
      }
      return { ...prev, [productId]: nextQty };
    });
  };

  const clearCart = () => setItems({});

  const cartEntries = useMemo<CartEntry[]>(() => {
    return products
      .filter((p) => (items[p.id] || 0) > 0)
      .map((product) => {
        const calc = calculateProductLine(product, items[product.id]);
        return {
          product,
          quantity: calc.quantity,
          freeQty: calc.freeQty,
          promoDiscount: calc.promoDiscount,
          totalDeliveredQty: calc.totalDeliveredQty,
          subtotal: calc.subtotal,
          discountSavings: calc.discountSavings,
          promoSavings: calc.promoSavings,
          totalSavings: calc.totalSavings,
        };
      });
  }, [products, items]);

  const totalItems = useMemo(
    () => cartEntries.reduce((sum, entry) => sum + entry.quantity, 0),
    [cartEntries]
  );

  const totalFreeItems = useMemo(
    () => cartEntries.reduce((sum, entry) => sum + entry.freeQty, 0),
    [cartEntries]
  );

  const totalDeliveredItems = totalItems + totalFreeItems;

  const totalPrice = useMemo(
    () => cartEntries.reduce((sum, entry) => sum + entry.subtotal, 0),
    [cartEntries]
  );

  const totalSavings = useMemo(
    () => cartEntries.reduce((sum, entry) => sum + entry.totalSavings, 0),
    [cartEntries]
  );

  const isFreeShipping = totalPrice >= FREE_SHIPPING_MIN_ORDER;
  const amountToFreeShipping = Math.max(0, FREE_SHIPPING_MIN_ORDER - totalPrice);
  const freeShippingProgress = Math.min(
    100,
    Math.round((totalPrice / FREE_SHIPPING_MIN_ORDER) * 100)
  );

  const showStickyBar =
    totalItems > 0 &&
    deliveryArea === "graha_merjosari_asri" &&
    !orderSectionVisible;

  return (
    <OrderCartContext.Provider
      value={{
        items,
        cartEntries,
        totalItems,
        totalFreeItems,
        totalDeliveredItems,
        totalPrice,
        totalSavings,
        isFreeShipping,
        amountToFreeShipping,
        orderSectionVisible,
        deliveryArea,
        setDeliveryArea,
        addItem,
        setItemQty,
        clearCart,
      }}
    >
      {children}

      {/* Sticky Bottom Cart Summary Bar */}
      {showStickyBar && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-xl">
          <div className="bg-slate-900 text-white rounded-2xl px-4 py-3 shadow-2xl border border-slate-800 space-y-2">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="text-xs font-medium truncate">
                  <span className="text-slate-300">
                    {totalItems} item
                    {totalFreeItems > 0 ? ` (+${totalFreeItems} Gratis)` : ""}
                  </span>
                  <span className="mx-1.5 text-slate-600">•</span>
                  {isFreeShipping ? (
                    <span className="text-emerald-400 font-bold">
                      Gratis Ongkir ✓
                    </span>
                  ) : (
                    <span className="text-amber-300 font-semibold">
                      Tambah {formatRupiah(amountToFreeShipping)} lagi untuk Gratis Ongkir
                    </span>
                  )}
                </div>
                <div className="flex items-baseline gap-2 truncate mt-0.5">
                  <span className="text-base font-extrabold text-white">
                    {formatRupiah(totalPrice)}
                  </span>
                  {totalSavings > 0 && (
                    <span className="text-[11px] font-bold text-emerald-400">
                      Hemat {formatRupiah(totalSavings)}
                    </span>
                  )}
                </div>
              </div>
              <a
                href="#order-section"
                className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs sm:text-sm transition-colors"
              >
                <span>Lanjut Pesan</span>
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
              </a>
            </div>
            {!isFreeShipping && (
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-400 rounded-full transition-all duration-300"
                  style={{ width: `${freeShippingProgress}%` }}
                />
              </div>
            )}
          </div>
        </div>
      )}
    </OrderCartContext.Provider>
  );
}
