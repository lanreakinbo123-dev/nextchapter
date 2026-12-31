"use client";

import Pricing from "@/components/Pricing";
import Footer from "@/components/Footer";
import LayoutThemeBar from "@/components/LayoutThemeBar";
import Navbar from "@/components/Navbar";

export default function PricingPage() {
  return (
    <main className="min-h-screen bg-[#070b18] text-slate-100 flex flex-col selection:bg-amber-500 selection:text-white">
      <LayoutThemeBar />
      <Navbar onOpenPricingModal={() => undefined} />
      <div className="pt-24">
        <Pricing onScrollToStudio={() => { window.location.href = "/build/cv"; }} />
      </div>
      <Footer />
    </main>
  );
}
