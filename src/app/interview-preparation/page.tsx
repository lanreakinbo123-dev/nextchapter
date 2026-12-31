import type { Metadata } from "next";
import InterviewPrep from "@/components/InterviewPrep";
import Footer from "@/components/Footer";
import InnerPageHeader from "@/components/InnerPageHeader";
import LayoutThemeBar from "@/components/LayoutThemeBar";

export const metadata: Metadata = {
  title: "Free Interview Preparation | Next Chapter",
  description: "Generate a free interview preparation pack from a job title, including common questions, STAR examples, tips, and questions to ask the interviewer.",
};

export default function InterviewPreparationPage() {
  return (
    <main className="min-h-screen bg-[#070b18] text-slate-100 flex flex-col">
      <LayoutThemeBar />
      <InnerPageHeader />
      <section className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-12">
        <p className="text-sm font-semibold uppercase tracking-wider text-amber-400">Free tool</p>
        <h1 className="mt-2 text-3xl sm:text-4xl font-black tracking-tight text-white">Free Interview Preparation Generator</h1>
        <p className="mt-3 text-base text-slate-300 leading-relaxed max-w-2xl">
          Enter a job title to generate common questions, role-relevant technical questions where useful, behavioural questions, suggested answers, STAR examples, tips, and questions to ask the interviewer.
        </p>
        <div className="mt-8">
          <InterviewPrep />
        </div>
      </section>
      <Footer />
    </main>
  );
}
