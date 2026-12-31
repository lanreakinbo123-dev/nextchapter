"use client";

import { useEffect } from "react";
import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import DocumentStudio from "@/components/DocumentStudio";
import HowItWorks from "@/components/HowItWorks";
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

  const openPricing = () => {
    window.location.href = "/pricing";
  };

  useEffect(() => {
    const redirectPricingHash = () => {
      if (window.location.hash === "#pricing") {
        window.location.replace("/pricing");
      }
    };
    redirectPricingHash();
    window.addEventListener("hashchange", redirectPricingHash);
    return () => window.removeEventListener("hashchange", redirectPricingHash);
  }, []);

  return (
    <main className="min-h-screen bg-[#070b18] text-slate-100 flex flex-col selection:bg-amber-500 selection:text-white">
      <LayoutThemeBar />
      <Navbar onOpenPricingModal={openPricing} onOpenStudio={scrollToStudio} />
      <Hero onScrollToStudio={scrollToStudio} onOpenPricing={openPricing} />
      <DocumentStudio />
      <HowItWorks onScrollToStudio={scrollToStudio} />
      <ServicePromos />
      <Faq />
      <Footer />
    </main>
  );
}
