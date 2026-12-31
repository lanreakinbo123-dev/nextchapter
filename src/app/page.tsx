"use client";

import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import DocumentStudio from "@/components/DocumentStudio";
import HowItWorks from "@/components/HowItWorks";
import Pricing from "@/components/Pricing";
import Faq from "@/components/Faq";
import Footer from "@/components/Footer";
import LayoutThemeBar from "@/components/LayoutThemeBar";
import ServicePromos from "@/components/ServicePromos";

export default function Home() {
  const scrollToStudio = () => {
    const el = document.getElementById("studio");
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  const scrollToPricing = () => {
    const el = document.getElementById("pricing");
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <main className="min-h-screen bg-[#070b18] text-slate-100 flex flex-col selection:bg-amber-500 selection:text-white">
      <LayoutThemeBar />
      <Navbar onOpenPricingModal={scrollToPricing} onOpenStudio={scrollToStudio} />
      <Hero onScrollToStudio={scrollToStudio} onOpenPricing={scrollToPricing} />
      <DocumentStudio />
      <HowItWorks onScrollToStudio={scrollToStudio} />
      <ServicePromos />
      <Pricing onScrollToStudio={scrollToStudio} />
      <Faq />
      <Footer />
    </main>
  );
}
