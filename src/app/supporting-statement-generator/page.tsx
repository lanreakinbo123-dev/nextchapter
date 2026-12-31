import Link from "next/link";
import SupportingStatementGenerator from "@/components/SupportingStatementGenerator";
import Footer from "@/components/Footer";
import JsonLd from "@/components/JsonLd";
import LayoutThemeBar from "@/components/LayoutThemeBar";
import InnerPageHeader from "@/components/InnerPageHeader";
import { isSupportingStatementEnabled } from "@/lib/phase3-db";
import { PAGE_SEO, faqJsonLd, pageMetadata, productJsonLd } from "@/lib/seo";
import { SUPPORTING_STATEMENT_PASS_COPY } from "@/lib/supporting-statement-copy";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata(PAGE_SEO.supportingStatement);

const FAQS = [
  { question: "What does ₦10,000 buy?", answer: SUPPORTING_STATEMENT_PASS_COPY },
  {
    question: "Is this only for UK or NHS applications?",
    answer: "No. The Supporting Statement Generator is for supporting statements of any kind, including Nigerian employers, UK and international roles, healthcare, education, public sector, and scholarships.",
  },
  {
    question: "Do I need an account?",
    answer: "You can fill in the form first. Login is required before payment so the pass, receipt, and saved statements stay on your account.",
  },
];

export default async function SupportingStatementGeneratorPage() {
  const enabled = await isSupportingStatementEnabled();
  return (
    <main className="min-h-screen bg-[#070b18] text-slate-100 flex flex-col">
      <JsonLd
        data={[
          productJsonLd({
            name: "Supporting Statement Generator",
            description: "Generate a supporting statement for any role, sector, or country.",
            price: "10000",
            path: "/supporting-statement-generator",
            available: enabled,
          }),
          faqJsonLd(FAQS),
        ]}
      />
      <LayoutThemeBar />
      <InnerPageHeader />
      <section className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-12">
        <p className="text-sm font-semibold uppercase tracking-wider text-amber-400">Premium service · ₦10,000 / 7 days</p>
        <h1 className="mt-2 text-3xl sm:text-4xl font-black tracking-tight text-white">Supporting Statement Generator</h1>
        <p className="mt-3 text-base text-slate-300 leading-relaxed max-w-2xl">
          Write a supporting statement for any role, sector, institution, or country. Use your real experience against the employer&apos;s requirements. Missing evidence is marked with a placeholder instead of invented facts.
        </p>
        <div className="mt-8">
          {enabled ? (
            <SupportingStatementGenerator />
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
