import { useEffect, useState } from "react";
import { fetchSiteData } from "@/lib/api";
import { DEFAULT_SITE_DATA } from "@/lib/defaults";
import type { SiteData } from "@/lib/types";
import ArticlePreviewSection from "./ArticlePreviewSection";
import CoverageArea from "./CoverageArea";
import FAQSection from "./FAQSection";
import FloatingWhatsApp from "./FloatingWhatsApp";
import Footer from "./Footer";
import Hero from "./Hero";
import HowItWorksStrip from "./HowItWorksStrip";
import Navbar from "./Navbar";
import { OrderCartProvider } from "./OrderCartContext";
import OrderForm from "./OrderForm";
import ProductSection from "./ProductSection";

export default function StorefrontApp() {
  const [siteData, setSiteData] = useState<SiteData>(DEFAULT_SITE_DATA);

  useEffect(() => {
    let active = true;
    fetchSiteData().then((data) => {
      if (active) setSiteData(data);
    });
    return () => {
      active = false;
    };
  }, []);

  const { products, settings, coverageAreas, faqs } = siteData;

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900 overflow-x-clip selection:bg-sky-500 selection:text-white">
      <Navbar waNumber={settings.wa_number} shopeeUrl={settings.shopee_url} />

      <OrderCartProvider products={products}>
        <main className="flex-1">
          <Hero
            promoBadge={settings.promo_badge}
            shopeeUrl={settings.shopee_url}
          />

          <ProductSection
            products={products}
            shopeeUrl={settings.shopee_url}
          />

          <HowItWorksStrip />

          <OrderForm
            products={products}
            waNumber={settings.wa_number}
            shopeeUrl={settings.shopee_url}
            deliveryEstimate={settings.delivery_estimate}
            operationalHours={settings.operational_hours}
          />

          <CoverageArea
            coverageAreas={coverageAreas}
            shopeeUrl={settings.shopee_url}
          />

          <ArticlePreviewSection />

          <FAQSection faqs={faqs} shopeeUrl={settings.shopee_url} />
        </main>

        <FloatingWhatsApp waNumber={settings.wa_number} />
      </OrderCartProvider>

      <Footer products={products} settings={settings} />
    </div>
  );
}
