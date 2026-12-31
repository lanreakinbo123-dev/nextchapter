"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export default function ServicePromos() {
  const [jdMatcherEnabled, setJdMatcherEnabled] = useState(false);

  useEffect(() => {
    void fetch("/api/service-config")
      .then((res) => res.json())
      .then((data) => setJdMatcherEnabled(Boolean(data.jdMatcher)))
      .catch(() => setJdMatcherEnabled(false));
  }, []);

  return (
    <section className="py-12 border-t border-white/5">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-3 gap-3">
        <Link href="/ats-cv-checker" className="rounded-2xl glass-panel p-5 border border-white/10 hover:border-amber-500/40">
          <h2 className="text-base font-bold text-white">Free ATS CV Checker</h2>
          <p className="mt-2 text-sm text-slate-300">Check whether your CV is ready for a job application.</p>
        </Link>
        <Link href="/interview-preparation" className="rounded-2xl glass-panel p-5 border border-white/10 hover:border-amber-500/40">
          <h2 className="text-base font-bold text-white">Interview preparation</h2>
          <p className="mt-2 text-sm text-slate-300">Practise questions and suggested answers from a job title.</p>
        </Link>
        {jdMatcherEnabled ? (
          <Link href="/job-description-cv-matcher" className="rounded-2xl glass-panel p-5 border border-white/10 hover:border-amber-500/40">
            <h2 className="text-base font-bold text-white">CV Matcher · ₦2,000</h2>
            <p className="mt-2 text-sm text-slate-300">Compare your CV with a job description.</p>
          </Link>
        ) : (
          <Link href="/build/cv" className="rounded-2xl glass-panel p-5 border border-white/10 hover:border-amber-500/40">
            <h2 className="text-base font-bold text-white">Start a CV</h2>
            <p className="mt-2 text-sm text-slate-300">Build a CV one step at a time.</p>
          </Link>
        )}
      </div>
    </section>
  );
}
