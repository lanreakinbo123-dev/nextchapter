import type { Metadata } from "next";
import Link from "next/link";
import JdMatcher from "@/components/JdMatcher";
import Footer from "@/components/Footer";
import LayoutThemeBar from "@/components/LayoutThemeBar";
import SiteLogo from "@/components/SiteLogo";
import { isJdMatcherEnabled } from "@/lib/phase2-db";
import { JD_MATCHER_REGEN_POLICY } from "@/lib/jd-matcher-copy";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Job Description CV Matcher | Next Chapter",
  description: "Upload your CV and paste a job description for a ₦2,000 compatibility analysis, missing keywords, and a downloadable matching report.",
};

const FAQS = [
  {
    question: "What does ₦2,000 buy?",
    answer: JD_MATCHER_REGEN_POLICY,
  },
  {
    question: "Do I need an account?",
    answer: "You can prepare your CV and job description first. Login is required before payment so the purchase, receipt, and report stay on your account.",
  },
  {
    question: "Is the score a guarantee?",
    answer: "No. The compatibility score is an estimate. It does not guarantee an interview, ATS approval, or employment.",
  },
];

export default async function JobDescriptionCvMatcherPage() {
  const enabled = await isJdMatcherEnabled();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: "Job Description CV Matcher",
    description: "Match an existing CV to a job description and download a compatibility report.",
    brand: { "@type": "Brand", name: "Next Chapter" },
    offers: {
      "@type": "Offer",
      priceCurrency: "NGN",
      price: "2000",
      availability: enabled ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url: "https://nextchaptercv.com/job-description-cv-matcher",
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
        <p className="text-sm font-semibold uppercase tracking-wider text-amber-400">Paid analysis · ₦2,000</p>
        <h1 className="mt-2 text-3xl sm:text-4xl font-black tracking-tight text-white">Job Description CV Matcher</h1>
        <p className="mt-3 text-base text-slate-300 leading-relaxed max-w-2xl">
          Upload your existing CV and paste a job description. Get an estimated compatibility score, matching skills, missing keywords, missing experience, and specific CV improvement recommendations.
        </p>
        <div className="mt-8">
          {enabled ? (
            <JdMatcher />
          ) : (
            <div className="glass-panel rounded-2xl p-6 border border-white/10">
              <p className="text-sm text-slate-300">This paid analysis is not available yet. The free ATS CV Checker and interview preparation tools remain available.</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link href="/ats-cv-checker" className="text-sm font-bold text-amber-400">Free ATS CV Checker</Link>
                <Link href="/build/cv" className="text-sm font-bold text-amber-400">CV Builder</Link>
              </div>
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
