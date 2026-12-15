import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { DEFAULT_SITE_DATA } from "./defaults.js";
import type {
  Brand,
  CoverageAreaItem,
  FAQItem,
  Product,
  PromoType,
  SiteData,
  SiteSettings,
} from "./types.js";

const DB_PATH = process.env.DB_PATH || "./data/hydromalang.db";
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

export const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("busy_timeout = 5000");
db.pragma("synchronous = NORMAL");
db.pragma("foreign_keys = ON");

export function checkDbHealth(): boolean {
  try {
    db.prepare("SELECT 1").get();
    return true;
  } catch {
    return false;
  }
}

export function closeDb(): void {
  try {
    db.close();
  } catch {
    // Ignore already closed
  }
}

db.exec(`
  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    brand TEXT NOT NULL DEFAULT 'Cleo',
    price INTEGER NOT NULL DEFAULT 0,
    original_price INTEGER,
    promo_type TEXT NOT NULL DEFAULT 'free_item',
    promo_buy_qty INTEGER NOT NULL DEFAULT 0,
    promo_free_qty INTEGER NOT NULL DEFAULT 0,
    promo_discount_amount INTEGER NOT NULL DEFAULT 0,
    unit TEXT NOT NULL DEFAULT '/ galon',
    badge TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    image TEXT NOT NULL DEFAULT 'https://cdn.hydromalang.com/cleo-galon-19L.webp',
    popular INTEGER NOT NULL DEFAULT 0,
    in_stock INTEGER NOT NULL DEFAULT 1,
    features TEXT NOT NULL DEFAULT '[]',
    wa_text TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS brands (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Segera Hadir',
    available INTEGER NOT NULL DEFAULT 0,
    description TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS site_settings (
    id TEXT PRIMARY KEY DEFAULT 'default',
    wa_number TEXT NOT NULL DEFAULT '628133332112',
    shopee_url TEXT NOT NULL DEFAULT 'https://shopee.co.id/hydromalang',
    free_shipping_area TEXT NOT NULL DEFAULT 'Perumahan Graha Merjosari Asri',
    delivery_estimate TEXT NOT NULL DEFAULT '10 - 20 Menit',
    operational_hours TEXT NOT NULL DEFAULT 'Setiap Hari: 07.00 - 21.00 WIB',
    promo_badge TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS coverage_areas (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Bisa via Shopee',
    is_primary INTEGER NOT NULL DEFAULT 0,
    sub_areas TEXT NOT NULL DEFAULT '[]',
    estimate TEXT NOT NULL DEFAULT '',
    badge TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS faqs (
    id TEXT PRIMARY KEY,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    shopee_link INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0
  );
`);

function parseJsonArray(raw: unknown): string[] {
  if (typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function mapProduct(row: Record<string, unknown>): Product {
  return {
    id: String(row.id),
    name: String(row.name),
    brand: String(row.brand),
    price: Number(row.price),
    original_price:
      row.original_price !== null && row.original_price !== undefined
        ? Number(row.original_price)
        : null,
    promo_type:
      row.promo_type === "discount_amount" ? "discount_amount" : "free_item",
    promo_buy_qty: Number(row.promo_buy_qty || 0),
    promo_free_qty: Number(row.promo_free_qty || 0),
    promo_discount_amount: Number(row.promo_discount_amount || 0),
    unit: String(row.unit),
    badge: String(row.badge),
    description: String(row.description),
    image: String(row.image),
    popular: Boolean(row.popular),
    in_stock: Boolean(row.in_stock),
    features: parseJsonArray(row.features),
    wa_text: String(row.wa_text),
    sort_order: Number(row.sort_order || 0),
  };
}

function mapBrand(row: Record<string, unknown>): Brand {
  return {
    id: String(row.id),
    name: String(row.name),
    status: String(row.status),
    available: Boolean(row.available),
    description: String(row.description),
    sort_order: Number(row.sort_order || 0),
  };
}

function mapCoverageArea(row: Record<string, unknown>): CoverageAreaItem {
  return {
    id: String(row.id),
    name: String(row.name),
    note: String(row.note),
    status: String(row.status),
    is_primary: Boolean(row.is_primary),
    sub_areas: parseJsonArray(row.sub_areas),
    estimate: String(row.estimate),
    badge: String(row.badge),
    sort_order: Number(row.sort_order || 0),
  };
}

function mapFaq(row: Record<string, unknown>): FAQItem {
  return {
    id: String(row.id),
    question: String(row.question),
    answer: String(row.answer),
    shopee_link: Boolean(row.shopee_link),
    sort_order: Number(row.sort_order || 0),
  };
}

export function seedDefaultData(): void {
  const upsertProduct = db.prepare(`
    INSERT INTO products (
      id, name, brand, price, original_price, promo_type,
      promo_buy_qty, promo_free_qty, promo_discount_amount,
      unit, badge, description, image, popular, in_stock,
      features, wa_text, sort_order, updated_at
    ) VALUES (
      @id, @name, @brand, @price, @original_price, @promo_type,
      @promo_buy_qty, @promo_free_qty, @promo_discount_amount,
      @unit, @badge, @description, @image, @popular, @in_stock,
      @features, @wa_text, @sort_order, datetime('now')
    )
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      brand = excluded.brand,
      price = excluded.price,
      original_price = excluded.original_price,
      promo_type = excluded.promo_type,
      promo_buy_qty = excluded.promo_buy_qty,
      promo_free_qty = excluded.promo_free_qty,
      promo_discount_amount = excluded.promo_discount_amount,
      unit = excluded.unit,
      badge = excluded.badge,
      description = excluded.description,
      image = excluded.image,
      popular = excluded.popular,
      in_stock = excluded.in_stock,
      features = excluded.features,
      wa_text = excluded.wa_text,
      sort_order = excluded.sort_order,
      updated_at = datetime('now')
  `);

  const upsertBrand = db.prepare(`
    INSERT INTO brands (id, name, status, available, description, sort_order)
    VALUES (@id, @name, @status, @available, @description, @sort_order)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      status = excluded.status,
      available = excluded.available,
      description = excluded.description,
      sort_order = excluded.sort_order
  `);

  const upsertSettingsStmt = db.prepare(`
    INSERT INTO site_settings (
      id, wa_number, shopee_url, free_shipping_area,
      delivery_estimate, operational_hours, promo_badge, updated_at
    ) VALUES (
      @id, @wa_number, @shopee_url, @free_shipping_area,
      @delivery_estimate, @operational_hours, @promo_badge, datetime('now')
    )
    ON CONFLICT(id) DO UPDATE SET
      wa_number = excluded.wa_number,
      shopee_url = excluded.shopee_url,
      free_shipping_area = excluded.free_shipping_area,
      delivery_estimate = excluded.delivery_estimate,
      operational_hours = excluded.operational_hours,
      promo_badge = excluded.promo_badge,
      updated_at = datetime('now')
  `);

  const upsertCoverage = db.prepare(`
    INSERT INTO coverage_areas (
      id, name, note, status, is_primary, sub_areas, estimate, badge, sort_order
    ) VALUES (
      @id, @name, @note, @status, @is_primary, @sub_areas, @estimate, @badge, @sort_order
    )
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      note = excluded.note,
      status = excluded.status,
      is_primary = excluded.is_primary,
      sub_areas = excluded.sub_areas,
      estimate = excluded.estimate,
      badge = excluded.badge,
      sort_order = excluded.sort_order
  `);

  const upsertFaq = db.prepare(`
    INSERT INTO faqs (id, question, answer, shopee_link, sort_order)
    VALUES (@id, @question, @answer, @shopee_link, @sort_order)
    ON CONFLICT(id) DO UPDATE SET
      question = excluded.question,
      answer = excluded.answer,
      shopee_link = excluded.shopee_link,
      sort_order = excluded.sort_order
  `);

  const tx = db.transaction(() => {
    for (const p of DEFAULT_SITE_DATA.products) {
      upsertProduct.run({
        ...p,
        original_price: p.original_price ?? null,
        promo_type: p.promo_type || "free_item",
        promo_buy_qty: p.promo_buy_qty || 0,
        promo_free_qty: p.promo_free_qty || 0,
        promo_discount_amount: p.promo_discount_amount || 0,
        popular: p.popular ? 1 : 0,
        in_stock: p.in_stock ? 1 : 0,
        features: JSON.stringify(p.features || []),
      });
    }

    for (const b of DEFAULT_SITE_DATA.brands) {
      upsertBrand.run({
        ...b,
        available: b.available ? 1 : 0,
      });
    }

    upsertSettingsStmt.run(DEFAULT_SITE_DATA.settings);

    for (const c of DEFAULT_SITE_DATA.coverageAreas) {
      upsertCoverage.run({
        ...c,
        is_primary: c.is_primary ? 1 : 0,
        sub_areas: JSON.stringify(c.sub_areas || []),
      });
    }

    for (const f of DEFAULT_SITE_DATA.faqs) {
      upsertFaq.run({
        ...f,
        shopee_link: f.shopee_link ? 1 : 0,
      });
    }
  });

  tx();
}

// Auto-seed on first startup if empty
const productCountRow = db
  .prepare("SELECT COUNT(*) as count FROM products")
  .get() as { count: number };
if (productCountRow.count === 0) {
  seedDefaultData();
  console.log("[DB] Initialized SQLite database with default Hydro Malang data.");
}

export function getProducts(): Product[] {
  const rows = db
    .prepare("SELECT * FROM products ORDER BY sort_order ASC, rowid ASC")
    .all() as Record<string, unknown>[];
  return rows.map(mapProduct);
}

export function getProductById(id: string): Product | null {
  const row = db
    .prepare("SELECT * FROM products WHERE id = ?")
    .get(id) as Record<string, unknown> | undefined;
  return row ? mapProduct(row) : null;
}

export function countProductsByImage(imageUrl: string, excludeId?: string): number {
  const row = excludeId
    ? (db
        .prepare("SELECT COUNT(*) as count FROM products WHERE image = ? AND id != ?")
        .get(imageUrl, excludeId) as { count: number })
    : (db
        .prepare("SELECT COUNT(*) as count FROM products WHERE image = ?")
        .get(imageUrl) as { count: number });
  return row.count;
}

export function createProduct(product: Product): Product {
  db.prepare(`
    INSERT INTO products (
      id, name, brand, price, original_price, promo_type,
      promo_buy_qty, promo_free_qty, promo_discount_amount,
      unit, badge, description, image, popular, in_stock,
      features, wa_text, sort_order, updated_at
    ) VALUES (
      @id, @name, @brand, @price, @original_price, @promo_type,
      @promo_buy_qty, @promo_free_qty, @promo_discount_amount,
      @unit, @badge, @description, @image, @popular, @in_stock,
      @features, @wa_text, @sort_order, datetime('now')
    )
  `).run({
    ...product,
    original_price: product.original_price ?? null,
    promo_type: (product.promo_type || "free_item") as PromoType,
    promo_buy_qty: product.promo_buy_qty || 0,
    promo_free_qty: product.promo_free_qty || 0,
    promo_discount_amount: product.promo_discount_amount || 0,
    popular: product.popular ? 1 : 0,
    in_stock: product.in_stock ? 1 : 0,
    features: JSON.stringify(product.features || []),
  });
  return getProductById(product.id)!;
}

export function updateProduct(product: Product): Product | null {
  const result = db
    .prepare(`
    UPDATE products SET
      name = @name,
      brand = @brand,
      price = @price,
      original_price = @original_price,
      promo_type = @promo_type,
      promo_buy_qty = @promo_buy_qty,
      promo_free_qty = @promo_free_qty,
      promo_discount_amount = @promo_discount_amount,
      unit = @unit,
      badge = @badge,
      description = @description,
      image = @image,
      popular = @popular,
      in_stock = @in_stock,
      features = @features,
      wa_text = @wa_text,
      sort_order = @sort_order,
      updated_at = datetime('now')
    WHERE id = @id
  `)
    .run({
      ...product,
      original_price: product.original_price ?? null,
      promo_type: (product.promo_type || "free_item") as PromoType,
      promo_buy_qty: product.promo_buy_qty || 0,
      promo_free_qty: product.promo_free_qty || 0,
      promo_discount_amount: product.promo_discount_amount || 0,
      popular: product.popular ? 1 : 0,
      in_stock: product.in_stock ? 1 : 0,
      features: JSON.stringify(product.features || []),
    });
  if (result.changes === 0) return null;
  return getProductById(product.id);
}

export function deleteProduct(id: string): boolean {
  const result = db.prepare("DELETE FROM products WHERE id = ?").run(id);
  return result.changes > 0;
}

export function createBrand(brand: Brand): Brand {
  db.prepare(`
    INSERT INTO brands (id, name, status, available, description, sort_order)
    VALUES (@id, @name, @status, @available, @description, @sort_order)
  `).run({ ...brand, available: brand.available ? 1 : 0 });
  const row = db
    .prepare("SELECT * FROM brands WHERE id = ?")
    .get(brand.id) as Record<string, unknown>;
  return mapBrand(row);
}

export function updateBrand(brand: Brand): Brand | null {
  const res = db
    .prepare(`
    UPDATE brands SET
      name = @name,
      status = @status,
      available = @available,
      description = @description,
      sort_order = @sort_order
    WHERE id = @id
  `)
    .run({ ...brand, available: brand.available ? 1 : 0 });
  if (res.changes === 0) return null;
  const row = db
    .prepare("SELECT * FROM brands WHERE id = ?")
    .get(brand.id) as Record<string, unknown>;
  return mapBrand(row);
}

export function deleteBrand(id: string): boolean {
  const res = db.prepare("DELETE FROM brands WHERE id = ?").run(id);
  return res.changes > 0;
}

export function upsertSettings(settings: SiteSettings): SiteSettings {
  db.prepare(`
    INSERT INTO site_settings (
      id, wa_number, shopee_url, free_shipping_area,
      delivery_estimate, operational_hours, promo_badge, updated_at
    ) VALUES (
      @id, @wa_number, @shopee_url, @free_shipping_area,
      @delivery_estimate, @operational_hours, @promo_badge, datetime('now')
    )
    ON CONFLICT(id) DO UPDATE SET
      wa_number = excluded.wa_number,
      shopee_url = excluded.shopee_url,
      free_shipping_area = excluded.free_shipping_area,
      delivery_estimate = excluded.delivery_estimate,
      operational_hours = excluded.operational_hours,
      promo_badge = excluded.promo_badge,
      updated_at = datetime('now')
  `).run(settings);

  return db
    .prepare("SELECT * FROM site_settings WHERE id = 'default'")
    .get() as SiteSettings;
}

export function createCoverage(item: CoverageAreaItem): CoverageAreaItem {
  db.prepare(`
    INSERT INTO coverage_areas (
      id, name, note, status, is_primary, sub_areas, estimate, badge, sort_order
    ) VALUES (
      @id, @name, @note, @status, @is_primary, @sub_areas, @estimate, @badge, @sort_order
    )
  `).run({
    ...item,
    is_primary: item.is_primary ? 1 : 0,
    sub_areas: JSON.stringify(item.sub_areas || []),
  });
  const row = db
    .prepare("SELECT * FROM coverage_areas WHERE id = ?")
    .get(item.id) as Record<string, unknown>;
  return mapCoverageArea(row);
}

export function updateCoverage(item: CoverageAreaItem): CoverageAreaItem | null {
  const res = db
    .prepare(`
    UPDATE coverage_areas SET
      name = @name,
      note = @note,
      status = @status,
      is_primary = @is_primary,
      sub_areas = @sub_areas,
      estimate = @estimate,
      badge = @badge,
      sort_order = @sort_order
    WHERE id = @id
  `)
    .run({
      ...item,
      is_primary: item.is_primary ? 1 : 0,
      sub_areas: JSON.stringify(item.sub_areas || []),
    });
  if (res.changes === 0) return null;
  const row = db
    .prepare("SELECT * FROM coverage_areas WHERE id = ?")
    .get(item.id) as Record<string, unknown>;
  return mapCoverageArea(row);
}

export function deleteCoverage(id: string): boolean {
  return db.prepare("DELETE FROM coverage_areas WHERE id = ?").run(id).changes > 0;
}

export function createFaq(item: FAQItem): FAQItem {
  db.prepare(`
    INSERT INTO faqs (id, question, answer, shopee_link, sort_order)
    VALUES (@id, @question, @answer, @shopee_link, @sort_order)
  `).run({ ...item, shopee_link: item.shopee_link ? 1 : 0 });
  const row = db
    .prepare("SELECT * FROM faqs WHERE id = ?")
    .get(item.id) as Record<string, unknown>;
  return mapFaq(row);
}

export function updateFaq(item: FAQItem): FAQItem | null {
  const res = db
    .prepare(`
    UPDATE faqs SET
      question = @question,
      answer = @answer,
      shopee_link = @shopee_link,
      sort_order = @sort_order
    WHERE id = @id
  `)
    .run({ ...item, shopee_link: item.shopee_link ? 1 : 0 });
  if (res.changes === 0) return null;
  const row = db
    .prepare("SELECT * FROM faqs WHERE id = ?")
    .get(item.id) as Record<string, unknown>;
  return mapFaq(row);
}

export function deleteFaq(id: string): boolean {
  return db.prepare("DELETE FROM faqs WHERE id = ?").run(id).changes > 0;
}

export function getSiteData(): SiteData {
  const products = getProducts();
  const brands = (
    db
      .prepare("SELECT * FROM brands ORDER BY sort_order ASC, rowid ASC")
      .all() as Record<string, unknown>[]
  ).map(mapBrand);

  const settingsRow = db
    .prepare("SELECT * FROM site_settings WHERE id = 'default'")
    .get() as SiteSettings | undefined;

  const coverageAreas = (
    db
      .prepare("SELECT * FROM coverage_areas ORDER BY sort_order ASC, rowid ASC")
      .all() as Record<string, unknown>[]
  ).map(mapCoverageArea);

  const faqs = (
    db
      .prepare("SELECT * FROM faqs ORDER BY sort_order ASC, rowid ASC")
      .all() as Record<string, unknown>[]
  ).map(mapFaq);

  return {
    products: products.length > 0 ? products : DEFAULT_SITE_DATA.products,
    brands: brands.length > 0 ? brands : DEFAULT_SITE_DATA.brands,
    settings: settingsRow || DEFAULT_SITE_DATA.settings,
    coverageAreas:
      coverageAreas.length > 0
        ? coverageAreas
        : DEFAULT_SITE_DATA.coverageAreas,
    faqs: faqs.length > 0 ? faqs : DEFAULT_SITE_DATA.faqs,
  };
}
