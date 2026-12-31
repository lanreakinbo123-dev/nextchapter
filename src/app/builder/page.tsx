"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import LayoutThemeBar from "@/components/LayoutThemeBar";
import { BUILDER_DOCUMENTS } from "@/lib/builder-flow";

export default function BuilderIndexPage() {
  return (
    <main className="min-h-screen bg-[#070b18] text-slate-100 flex flex-col">
      <LayoutThemeBar />
      <Navbar />
      <section className="flex-1 pt-36 sm:pt-40 pb-16 px-4">
        <div className="max-w-3xl mx-auto">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-400">Builder</p>
          <h1 className="mt-2 text-3xl sm:text-4xl font-black text-white">What would you like to create?</h1>
          <p className="mt-3 text-slate-300">Choose a document and we will take you through one question at a time.</p>
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {BUILDER_DOCUMENTS.map((item) => (
              <Link
                key={item.id}
                href={`/build/${item.slug}`}
                className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 hover:border-amber-500/40"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-lg font-bold text-white">{item.label}</span>
                  <ArrowRight className="w-4 h-4 text-amber-400" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
      <Footer />
    </main>
  );
}
