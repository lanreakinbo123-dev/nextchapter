import type { Metadata } from "next";
import Link from "next/link";
import LinkedInOptimiser from "@/components/LinkedInOptimiser";
import Footer from "@/components/Footer";
import LayoutThemeBar from "@/components/LayoutThemeBar";
import SiteLogo from "@/components/SiteLogo";
import { isLinkedInOptimiserEnabled } from "@/lib/phase4-db";
import { LINKEDIN_OPTIMISER_PASS_COPY, LINKEDIN_OPTIMISER_PRIVACY } from "@/lib/linkedin-optimiser-copy";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "LinkedIn Profile Optimiser | Next Chapter",
  description: "Optimise a LinkedIn headline, About section, experience, skills, and keywords. ₦5,000 buys a 7-day pass. Never enter a LinkedIn password.",
};

const FAQS = [
  { question: "What does ₦5,000 buy?", answer: LINKEDIN_OPTIMISER_PASS_COPY },
  { question: "Do you need my LinkedIn password?", answer: LINKEDIN_OPTIMISER_PRIVACY },
  {
    question: "Is this the same as the CV Weekly Pass?",
    answer: "No. The LinkedIn Profile Optimiser is a standalone 7-day pass. A CV Weekly Pass does not unlock LinkedIn downloads, and a LinkedIn payment does not unlock CV downloads.",
  },
];

export default async function LinkedInProfileOptimiserPage() {
  const enabled = await isLinkedInOptimiserEnabled();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: "LinkedIn Profile Optimiser",
    description: "Optimise a LinkedIn profile from pasted text, a CV, or professional experience.",
    brand: { "@type": "Brand", name: "Next Chapter" },
    offers: {
      "@type": "Offer",
      priceCurrency: "NGN",
      price: "5000",
      availability: enabled ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url: "https://nextchaptercv.com/linkedin-profile-optimiser",
    },
  };

  return (
    <main className="min-h-screen bg-[#070b18] text-slate-100 flex flex-col">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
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
      <section className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-12">
        <p className="text-sm font-semibold uppercase tracking-wider text-amber-400">Paid service · ₦5,000 / 7 days</p>
        <h1 className="mt-2 text-3xl sm:text-4xl font-black tracking-tight text-white">LinkedIn Profile Optimiser</h1>
        <p className="mt-3 text-base text-slate-300 leading-relaxed max-w-2xl">
          Improve a LinkedIn headline, About section, experience descriptions, skills, keywords, and achievements from profile text, a CV, or typed experience.
        </p>
        <div className="mt-8">
          {enabled ? (
            <LinkedInOptimiser />
          ) : (
            <div className="glass-panel rounded-2xl p-6 border border-white/10">
              <p className="text-sm text-slate-300">This paid service is not available yet. The CV Builder and free tools remain available.</p>
              <Link href="/build/cv" className="mt-4 inline-block text-sm font-bold text-amber-400">CV Builder</Link>
            </div>
          )}
        </div>
        <section className="mt-12 max-w-3xl">
          <h2 className="text-xl font-bold text-white">Questions</h2>
          <div className="mt-4 space-y-4">
            {FAQS.map((item) => (
              <div key={item.question}>
                <h3 className="text-sm font-bold text-white">{item.question}</h3>
                <p className="mt-1 text-sm text-slate-300">{item.answer}</p>
              </div>
            ))}
          </div>
        </section>
      </section>
      <Footer />
    </main>
  );
}
