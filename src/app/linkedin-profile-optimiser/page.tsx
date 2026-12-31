import Link from "next/link";
import LinkedInOptimiser from "@/components/LinkedInOptimiser";
import Footer from "@/components/Footer";
import JsonLd from "@/components/JsonLd";
import LayoutThemeBar from "@/components/LayoutThemeBar";
import InnerPageHeader from "@/components/InnerPageHeader";
import { isLinkedInOptimiserEnabled } from "@/lib/phase4-db";
import { PAGE_SEO, faqJsonLd, pageMetadata, productJsonLd } from "@/lib/seo";
import { LINKEDIN_OPTIMISER_PASS_COPY, LINKEDIN_OPTIMISER_PRIVACY } from "@/lib/linkedin-optimiser-copy";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata(PAGE_SEO.linkedin);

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
  return (
    <main className="min-h-screen bg-[#070b18] text-slate-100 flex flex-col">
      <JsonLd
        data={[
          productJsonLd({
            name: "LinkedIn Profile Optimiser",
            description: "Optimise a LinkedIn profile from pasted text, a CV, or professional experience.",
            price: "5000",
            path: "/linkedin-profile-optimiser",
            available: enabled,
          }),
          faqJsonLd(FAQS),
        ]}
      />
      <LayoutThemeBar />
      <InnerPageHeader />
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
