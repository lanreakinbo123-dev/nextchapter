import Link from "next/link";
import { ArrowRight, Upload } from "lucide-react";

export default function Hero() {
  return (
    <section className="relative pt-36 sm:pt-40 pb-10 sm:pb-12">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center">
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
          Build your next chapter
        </h1>
        <p className="mt-4 text-base sm:text-lg text-slate-300 leading-relaxed">
          Create a CV, cover letter, personal statement, or Statement of Purpose (Student Visa), one clear step at a time.
        </p>
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="/build/cv"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl font-bold text-base text-white bg-amber-600 hover:bg-amber-500 shadow-lg shadow-amber-600/30"
          >
            <span>Create my CV</span>
            <ArrowRight className="w-5 h-5" />
          </Link>
          <Link
            href="/build/cv?step=upload"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl font-bold text-base text-slate-100 border border-white/15 bg-white/5 hover:border-amber-500/40"
          >
            <Upload className="w-4 h-4" />
            <span>Upload a CV</span>
          </Link>
        </div>
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 text-left">
          <Link href="/build/cover-letter" className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 hover:border-amber-500/40">
            <div className="text-sm font-bold text-white">Cover letter</div>
            <p className="mt-1 text-xs text-slate-300">A letter for one employer and role.</p>
          </Link>
          <Link href="/build/personal-statement" className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 hover:border-amber-500/40">
            <div className="text-sm font-bold text-white">Personal statement</div>
            <p className="mt-1 text-xs text-slate-300">Scholarship, MSc, or visa statement.</p>
          </Link>
          <Link href="/build/statement-of-purpose" className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 hover:border-amber-500/40">
            <div className="text-sm font-bold text-white">Statement of Purpose (Student Visa)</div>
            <p className="mt-1 text-xs text-slate-300">Student visa SoP for a named course. ₦10,000 for 7 days.</p>
          </Link>
          <Link href="/linkedin-profile-optimiser" className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 hover:border-amber-500/40 sm:col-start-3">
            <div className="text-sm font-bold text-white">LinkedIn Profile Optimiser</div>
            <p className="mt-1 text-xs text-slate-300">Headline, About, experience, and keywords. ₦5,000 for 7 days.</p>
          </Link>
        </div>
      </div>
    </section>
  );
}
