import assert from "node:assert/strict";
import test from "node:test";
import { ARTICLES } from "../src/lib/articles.js";
import { DEFAULT_PRODUCTS, DEFAULT_SETTINGS, formatRupiah } from "../src/lib/defaults.js";
import { calculateProductLine, getDiscountInfo, getPromoInfo } from "../src/lib/promo.js";
import type { Product } from "../src/lib/types.js";

test("getDiscountInfo handles discount and non-discount cases", () => {
  const discounted = getDiscountInfo(20000, 25000);
  assert.equal(discounted.hasDiscount, true);
  assert.equal(discounted.originalPrice, 25000);
  assert.equal(discounted.discountAmount, 5000);
  assert.equal(discounted.discountPercent, 20);

  const noDiscount = getDiscountInfo(20000, null);
  assert.equal(noDiscount.hasDiscount, false);
  assert.equal(noDiscount.discountAmount, 0);
  assert.equal(noDiscount.discountPercent, 0);

  const lowerOriginal = getDiscountInfo(20000, 18000);
  assert.equal(lowerOriginal.hasDiscount, false);
});

test("getPromoInfo calculates free_item and discount_amount promos", () => {
  const freePromoProduct = {
    price: 20000,
    promo_type: "free_item" as const,
    promo_buy_qty: 5,
    promo_free_qty: 1,
    promo_discount_amount: 0,
  };

  const free0 = getPromoInfo(freePromoProduct, 0);
  assert.equal(free0.hasPromo, true);
  assert.equal(free0.freeQty, 0);
  assert.equal(free0.totalDeliveredQty, 0);
  assert.equal(free0.remainingForNextFree, 5);

  const free5 = getPromoInfo(freePromoProduct, 5);
  assert.equal(free5.freeQty, 1);
  assert.equal(free5.totalDeliveredQty, 6);
  assert.equal(free5.label, "Beli 5 Gratis 1");

  const discountPromoProduct = {
    price: 20000,
    promo_type: "discount_amount" as const,
    promo_buy_qty: 3,
    promo_free_qty: 0,
    promo_discount_amount: 5000,
  };
  const disc6 = getPromoInfo(discountPromoProduct, 6);
  assert.equal(disc6.promoDiscount, 10000);
  assert.equal(disc6.freeQty, 0);
  assert.match(disc6.label, /Beli 3 Diskon/);

  const hugeDiscount = getPromoInfo(
    { ...discountPromoProduct, promo_buy_qty: 1, promo_discount_amount: 999999 },
    2
  );
  assert.equal(hugeDiscount.promoDiscount, 40000);
});

test("calculateProductLine computes totals and combined savings", () => {
  const sample: Product = {
    ...DEFAULT_PRODUCTS[0],
    price: 20000,
    original_price: 24000,
    promo_type: "free_item",
    promo_buy_qty: 5,
    promo_free_qty: 1,
    promo_discount_amount: 0,
  };
  const line = calculateProductLine(sample, 5);
  assert.equal(line.subtotal, 100000);
  assert.equal(line.originalSubtotal, 120000);
  assert.equal(line.discountSavings, 20000);
  assert.equal(line.promoSavings, 20000);
  assert.equal(line.totalSavings, 40000);
  assert.equal(line.totalDeliveredQty, 6);
});

test("ARTICLES and DEFAULT_PRODUCTS have valid metadata and URLs", () => {
  assert.ok(ARTICLES.length >= 4);
  const slugs = new Set<string>();
  for (const a of ARTICLES) {
    assert.ok(a.slug.length > 0);
    assert.ok(!slugs.has(a.slug), `Duplicate slug: ${a.slug}`);
    slugs.add(a.slug);
    assert.ok(a.title.length > 5);
    assert.ok(a.excerpt.length > 10);
    assert.match(a.image, /^https:\/\//);
    assert.ok(a.sections.length > 0);
  }

  assert.ok(DEFAULT_PRODUCTS.length > 0);
  for (const p of DEFAULT_PRODUCTS) {
    assert.ok(p.price > 0);
    assert.ok(p.name.length > 0);
  }
  assert.ok(DEFAULT_SETTINGS.wa_number.length >= 8);
  assert.match(DEFAULT_SETTINGS.shopee_url, /^https:\/\//);
  assert.match(formatRupiah(20000), /20\.000/);
});
