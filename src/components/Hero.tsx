"use client";

import { ArrowRight } from "lucide-react";

interface HeroProps {
  onScrollToStudio: () => void;
  onOpenPricing: () => void;
}

export default function Hero({ onScrollToStudio }: HeroProps) {
  return (
    <section className="relative pt-36 sm:pt-40 pb-10 sm:pb-12">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center">
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
          Create your CV, cover letter, or personal statement
        </h1>
        <p className="mt-4 text-base sm:text-lg text-slate-300 leading-relaxed">
          Choose a document, pick your experience level, fill in your details, select a template, and download in PDF or Word.
        </p>
        <button
          type="button"
          onClick={onScrollToStudio}
          className="mt-8 inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl font-bold text-base text-white bg-amber-600 hover:bg-amber-500 shadow-lg shadow-amber-600/30 transition-colors"
        >
          <span>Start building</span>
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </section>
  );
}
