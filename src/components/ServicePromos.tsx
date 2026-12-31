import Link from "next/link";

export default function ServicePromos() {
  return (
    <>
      <section className="py-16 sm:py-20 border-t border-white/5">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center">
          <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
            NOT SURE IF YOUR CV IS JOB-READY?
          </h2>
          <p className="mt-4 text-base text-slate-300 leading-relaxed">
            Check your CV for FREE and discover areas that need improvement before your next job application.
          </p>
          <Link
            href="/ats-cv-checker"
            className="mt-8 inline-flex items-center justify-center px-8 py-3.5 rounded-xl font-bold text-base text-white bg-amber-600 hover:bg-amber-500"
          >
            CHECK MY CV FOR FREE
          </Link>
        </div>
      </section>

      <section className="pb-12">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <div className="glass-panel rounded-2xl p-5 border border-white/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-white">Free interview preparation</h2>
              <p className="text-sm text-slate-300 mt-1">Generate practice questions and suggested answers from a job title.</p>
            </div>
            <Link href="/interview-preparation" className="text-sm font-bold text-amber-400 hover:text-amber-300">
              Prepare for an interview
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
