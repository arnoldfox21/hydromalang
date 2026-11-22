import { formatRupiah } from "./defaults";
import type { Product, PromoType } from "./types";

export interface DiscountInfo {
  hasDiscount: boolean;
  originalPrice: number;
  discountAmount: number;
  discountPercent: number;
}

export interface PromoInfo {
  hasPromo: boolean;
  promoType: PromoType;
  buyQty: number;
  freePerSet: number;
  discountPerSet: number;
  freeQty: number;
  promoDiscount: number;
  totalDeliveredQty: number;
  remainingForNextFree: number;
  label: string;
}

export interface ProductLineCalculation {
  quantity: number;
  freeQty: number;
  promoDiscount: number;
  totalDeliveredQty: number;
  subtotal: number;
  originalSubtotal: number;
  discountSavings: number;
  promoSavings: number;
  totalSavings: number;
  discount: DiscountInfo;
  promo: PromoInfo;
}

export function getDiscountInfo(
  price: number,
  originalPrice?: number | null
): DiscountInfo {
  const validOriginal =
    typeof originalPrice === "number" &&
    Number.isFinite(originalPrice) &&
    originalPrice > price;

  if (!validOriginal) {
    return {
      hasDiscount: false,
      originalPrice: price,
      discountAmount: 0,
      discountPercent: 0,
    };
  }

  const discountAmount = originalPrice - price;
  const discountPercent = Math.round((discountAmount / originalPrice) * 100);

  return {
    hasDiscount: true,
    originalPrice,
    discountAmount,
    discountPercent,
  };
}

export function getPromoInfo(
  product: Pick<
    Product,
    "price" | "promo_type" | "promo_buy_qty" | "promo_free_qty" | "promo_discount_amount"
  >,
  quantity: number
): PromoInfo {
  const promoType: PromoType =
    product.promo_type === "discount_amount" ? "discount_amount" : "free_item";
  const buyQty = Math.max(0, Math.floor(Number(product.promo_buy_qty) || 0));
  const freePerSet = Math.max(
    0,
    Math.floor(Number(product.promo_free_qty) || 0)
  );
  const discountPerSet = Math.max(
    0,
    Math.floor(Number(product.promo_discount_amount) || 0)
  );

  const hasPromo =
    buyQty > 0 &&
    (promoType === "discount_amount" ? discountPerSet > 0 : freePerSet > 0);

  if (!hasPromo) {
    return {
      hasPromo: false,
      promoType,
      buyQty: 0,
      freePerSet: 0,
      discountPerSet: 0,
      freeQty: 0,
      promoDiscount: 0,
      totalDeliveredQty: quantity,
      remainingForNextFree: 0,
      label: "",
    };
  }

  const safeQty = Math.max(0, Math.floor(quantity));
  const setsEarned = Math.floor(safeQty / buyQty);
  const remainder = safeQty % buyQty;
  const remainingForNextFree = remainder === 0 ? buyQty : buyQty - remainder;

  const freeQty = promoType === "free_item" ? setsEarned * freePerSet : 0;
  const rawPromoDiscount =
    promoType === "discount_amount" ? setsEarned * discountPerSet : 0;
  const promoDiscount = Math.min(product.price * safeQty, rawPromoDiscount);

  const label =
    promoType === "discount_amount"
      ? `Beli ${buyQty} Diskon ${formatRupiah(discountPerSet)}`
      : `Beli ${buyQty} Gratis ${freePerSet}`;

  return {
    hasPromo: true,
    promoType,
    buyQty,
    freePerSet,
    discountPerSet,
    freeQty,
    promoDiscount,
    totalDeliveredQty: safeQty + freeQty,
    remainingForNextFree,
    label,
  };
}

export function calculateProductLine(
  product: Product,
  quantity: number
): ProductLineCalculation {
  const safeQty = Math.max(0, Math.floor(quantity));
  const discount = getDiscountInfo(product.price, product.original_price);
  const promo = getPromoInfo(product, safeQty);

  const baseSubtotal = product.price * safeQty;
  const subtotal = Math.max(0, baseSubtotal - promo.promoDiscount);
  const originalSubtotal = discount.originalPrice * safeQty;
  const discountSavings = discount.hasDiscount
    ? discount.discountAmount * safeQty
    : 0;
  const promoSavings = promo.freeQty * product.price + promo.promoDiscount;

  return {
    quantity: safeQty,
    freeQty: promo.freeQty,
    promoDiscount: promo.promoDiscount,
    totalDeliveredQty: promo.totalDeliveredQty,
    subtotal,
    originalSubtotal,
    discountSavings,
    promoSavings,
    totalSavings: discountSavings + promoSavings,
    discount,
    promo,
  };
}
