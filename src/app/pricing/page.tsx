"use client";

import Link from "next/link";
import Pricing from "@/components/Pricing";
import Footer from "@/components/Footer";
import LayoutThemeBar from "@/components/LayoutThemeBar";
import SiteLogo from "@/components/SiteLogo";

export default function PricingPage() {
  return (
    <main className="min-h-screen bg-[#070b18] text-slate-100 flex flex-col selection:bg-amber-500 selection:text-white">
      <LayoutThemeBar />
      <header className="site-header border-b border-white/10 bg-[#070b18]/85 backdrop-blur-md pt-[52px]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between gap-4">
          <Link href="/" className="inline-flex items-center">
            <SiteLogo />
          </Link>
          <Link href="/" className="text-sm font-medium text-slate-300 hover:text-amber-400">
            Back to home
          </Link>
        </div>
      </header>
      <Pricing onScrollToStudio={() => { window.location.href = "/build/cv"; }} />
      <Footer />
    </main>
  );
}
