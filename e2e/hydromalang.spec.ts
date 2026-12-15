import { expect, test } from "@playwright/test";

test.describe("Hydro Malang E2E Full Suite", () => {
  test("Homepage loads, renders products, updates cart, and opens assistant widget", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page).toHaveTitle(/Hydro Malang/);
    await expect(page.locator("h1").first()).toBeVisible();

    // Product catalog renders & add-to-cart / order interaction works
    const addButtons = page.getByRole("button", { name: /\+ Keranjang|Tambah|Pesan/i });
    await expect(addButtons.first()).toBeVisible();
    await addButtons.first().click();

    // Verify order summary / selected product appears
    await expect(page.locator("#order-section")).toBeVisible();

    // Floating Assistant widget opens and closes cleanly
    const assistantBtn = page.getByRole("button", {
      name: /Buka Hydro Malang Assistant/i,
    });
    await expect(assistantBtn).toBeVisible();
    await assistantBtn.click();
    await expect(
      page.getByRole("heading", { name: /Hydro Malang Assistant/i })
    ).toBeVisible();
    await page
      .getByRole("button", { name: /Tutup Hydro Malang Assistant/i })
      .first()
      .click();

    expect(pageErrors).toEqual([]);
  });

  test("Bot WA page shows updated -25% pricing and keeps fixed phone screen height", async ({
    page,
  }) => {
    await page.goto("/bot-wa/", { waitUntil: "networkidle" });

    // Verify updated -25% pricing is displayed and old pricing is gone
    const bodyText = await page.locator("body").innerText();
    expect(bodyText).toContain("Rp 112.000");
    expect(bodyText).toContain("Rp 281.000");
    expect(bodyText).toContain("Mulai Rp 675.000");
    expect(bodyText).not.toContain("Rp 149.000");
    expect(bodyText).not.toContain("Rp 374.000");
    expect(bodyText).not.toContain("Rp 900.000");

    // Verify fixed phone frame height in playing phase
    const phoneFrame = page.getByTestId("wabot-phone-frame");
    await expect(phoneFrame).toBeVisible();
    const initialBox = await phoneFrame.boundingBox();
    expect(initialBox).not.toBeNull();
    const initialHeight = Math.round(initialBox!.height);
    expect(initialHeight).toBe(660);

    // Switch to interactive phase and assert exact same height
    await page.getByRole("button", { name: /Lewati & Coba/i }).click();
    const input = page.getByLabel("Ketik pesan simulasi ke Bot WhatsApp");
    await expect(input).toBeVisible();
    const afterSkipBox = await phoneFrame.boundingBox();
    expect(Math.round(afterSkipBox!.height)).toBe(initialHeight);

    // Switch across all 3 scenarios and assert height never changes
    for (const tabLabel of ["CS 24 Jam / Jasa", "Kost / Booking", "Depot Air / Toko"]) {
      await page.getByRole("button", { name: tabLabel }).click();
      const skipBtn = page.getByRole("button", { name: /Lewati & Coba/i });
      if (await skipBtn.isVisible().catch(() => false)) {
        await skipBtn.click();
      }
      const box = await phoneFrame.boundingBox();
      expect(Math.round(box!.height)).toBe(initialHeight);
    }

    // Send an interactive test message and verify user bubble appears
    await input.fill("Halo bot, cek stok Cleo 15L");
    await page.getByRole("button", { name: "Kirim pesan tes" }).click();
    await expect(
      phoneFrame.getByText("Halo bot, cek stok Cleo 15L")
    ).toBeVisible();
    const afterChatBox = await phoneFrame.boundingBox();
    expect(Math.round(afterChatBox!.height)).toBe(initialHeight);
  });

  test("Subpages, footer links, articles, and custom 404 page work properly", async ({
    page,
  }) => {
    // Tentang Kami & footer links
    await page.goto("/tentang-kami/", { waitUntil: "networkidle" });
    await expect(page.locator("h1").first()).toBeVisible();
    const badHashes = await page
      .locator('footer a[href="#beranda"], footer a[href="#produk"]')
      .count();
    expect(badHashes).toBe(0);

    // Artikel index -> detail navigation
    await page.goto("/artikel/", { waitUntil: "networkidle" });
    const firstArticle = page.locator('main a[href^="/artikel/"]').first();
    await expect(firstArticle).toBeVisible();
    await firstArticle.click();
    await expect(page).toHaveURL(/\/artikel\/.+\//);
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.locator("footer")).toBeVisible();

    // Custom 404 page
    const res404 = await page.goto("/halaman-tidak-ada-e2e-check");
    expect(res404?.status()).toBe(404);
    await expect(page.getByText("Halaman Tidak Ditemukan")).toBeVisible();
    await page.getByRole("link", { name: "Kembali ke Beranda" }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("Admin login page renders and live API healthcheck responds when running against prod", async ({
    page,
    request,
  }) => {
    await page.goto("/admin/login/", { waitUntil: "networkidle" });
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.getByRole("button", { name: /Masuk|Login/i })).toBeVisible();

    if (process.env.E2E_BASE_URL?.includes("hydromalang.com")) {
      const healthRes = await request.get("https://api.hydromalang.com/health");
      expect(healthRes.status()).toBe(200);
      const siteRes = await request.get("https://api.hydromalang.com/api/site-data");
      expect(siteRes.status()).toBe(200);
      const siteJson = await siteRes.json();
      expect(Array.isArray(siteJson.products)).toBe(true);
      expect(siteJson.products.length).toBeGreaterThan(0);
    }
  });
});
