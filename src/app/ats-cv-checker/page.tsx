import type { Metadata } from "next";
import AtsChecker from "@/components/AtsChecker";
import Footer from "@/components/Footer";
import InnerPageHeader from "@/components/InnerPageHeader";
import LayoutThemeBar from "@/components/LayoutThemeBar";

export const metadata: Metadata = {
  title: "Free ATS CV Checker | Next Chapter",
  description: "Upload a PDF or Word CV for a free ATS readiness check, score rubric, and practical recommendations. No account or payment required.",
};

export default function AtsCvCheckerPage() {
  return (
    <main className="min-h-screen bg-[#070b18] text-slate-100 flex flex-col">
      <LayoutThemeBar />
      <InnerPageHeader />
      <section className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-12">
        <p className="text-sm font-semibold uppercase tracking-wider text-amber-400">Free tool</p>
        <h1 className="mt-2 text-3xl sm:text-4xl font-black tracking-tight text-white">Free ATS CV Checker</h1>
        <p className="mt-3 text-base text-slate-300 leading-relaxed max-w-2xl">
          Upload your CV to review structure, missing sections, keywords, and ATS readability. The score is an estimate only and does not guarantee ATS approval or employment.
        </p>
        <div className="mt-8">
          <AtsChecker />
        </div>
      </section>
      <Footer />
    </main>
  );
}
