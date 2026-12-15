import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import ProductSection from "@/components/ProductSection";
import OrderForm from "@/components/OrderForm";
import CoverageArea from "@/components/CoverageArea";
import FAQSection from "@/components/FAQSection";
import Footer from "@/components/Footer";
import FloatingWhatsApp from "@/components/FloatingWhatsApp";
import { OrderCartProvider } from "@/components/OrderCartContext";
import { getSiteData } from "@/lib/data";

export const revalidate = 60;

export default async function Home() {
  const { products, settings, coverageAreas, faqs } = await getSiteData();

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

          <FAQSection faqs={faqs} shopeeUrl={settings.shopee_url} />
        </main>

        <FloatingWhatsApp waNumber={settings.wa_number} />
      </OrderCartProvider>

      <Footer products={products} settings={settings} />
    </div>
  );
}
