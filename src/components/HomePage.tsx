"use client";

import { useEffect } from "react";
import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import HowItWorks from "@/components/HowItWorks";
import Faq from "@/components/Faq";
import Footer from "@/components/Footer";
import LayoutThemeBar from "@/components/LayoutThemeBar";
import ServicePromos from "@/components/ServicePromos";
import TemplateGallery from "@/components/TemplateGallery";
import { readGuestDraft } from "@/lib/guest-draft";
import { slugFromDocument, type BuilderDocument } from "@/lib/builder-flow";

export default function HomePage() {
  const openPricing = () => {
    window.location.href = "/pricing";
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const redirectPricingHash = () => {
      if (window.location.hash === "#pricing") {
        window.location.replace("/pricing");
      }
    };
    const redirectStudio = () => {
      const returningFromCheckout = Boolean(params.get("reference") || params.get("trxref"));
      const returningFromAuth = params.has("auth_error");
      if (window.location.hash !== "#studio" && !returningFromCheckout && !returningFromAuth) return;
      const draft = readGuestDraft<{ documentType?: BuilderDocument }>();
      const slug = draft?.documentType ? slugFromDocument(draft.documentType) : "cv";
      const next = new URL(`/build/${slug}`, window.location.origin);
      params.forEach((value, key) => next.searchParams.set(key, value));
      if (returningFromCheckout || returningFromAuth || draft) next.searchParams.set("step", "finalise");
      window.location.replace(`${next.pathname}${next.search}`);
    };
    redirectPricingHash();
    redirectStudio();
    window.addEventListener("hashchange", redirectPricingHash);
    window.addEventListener("hashchange", redirectStudio);
    return () => {
      window.removeEventListener("hashchange", redirectPricingHash);
      window.removeEventListener("hashchange", redirectStudio);
    };
  }, []);

  return (
    <main className="min-h-screen bg-[#070b18] text-slate-100 flex flex-col selection:bg-amber-500 selection:text-white">
      <LayoutThemeBar />
      <Navbar onOpenPricingModal={openPricing} />
      <Hero />
      <HowItWorks />
      <section className="pb-8">
        <div className="max-w-5xl mx-auto px-4">
          <TemplateGallery compact />
        </div>
      </section>
      <ServicePromos />
      <Faq />
      <Footer />
    </main>
  );
}
