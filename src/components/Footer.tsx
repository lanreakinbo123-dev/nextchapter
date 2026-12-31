"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUp } from "lucide-react";
import SiteLogo from "@/components/SiteLogo";

export default function Footer() {
  const [jdMatcherEnabled, setJdMatcherEnabled] = useState(false);
  const [supportingStatementEnabled, setSupportingStatementEnabled] = useState(false);
  const [linkedInOptimiserEnabled, setLinkedInOptimiserEnabled] = useState(false);
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    void fetch("/api/service-config")
      .then((res) => res.json())
      .then((data) => {
        setJdMatcherEnabled(Boolean(data.jdMatcher));
        setSupportingStatementEnabled(Boolean(data.supportingStatement));
        setLinkedInOptimiserEnabled(Boolean(data.linkedInOptimiser));
      })
      .catch(() => {
        setJdMatcherEnabled(false);
        setSupportingStatementEnabled(false);
        setLinkedInOptimiserEnabled(false);
      });
  }, []);

  return (
    <footer className="border-t border-white/10 bg-[#05080e] text-slate-400 text-sm">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
          <Link href="/" className="inline-flex items-center">
            <SiteLogo className="site-logo-footer" />
          </Link>
          <div className="flex flex-wrap items-center gap-5 text-sm">
            <Link href="/builder" className="hover:text-amber-400 transition-colors">Builder</Link>
            <Link href="/pricing" className="hover:text-amber-400 transition-colors">₦5,000 / ₦20,000</Link>
            <Link href="/ats-cv-checker" className="hover:text-amber-400 transition-colors">ATS CV Checker</Link>
            <Link href="/interview-preparation" className="hover:text-amber-400 transition-colors">Interview Preparation</Link>
            {jdMatcherEnabled ? (
              <Link href="/job-description-cv-matcher" className="hover:text-amber-400 transition-colors">CV Matcher · ₦2,000</Link>
            ) : null}
            {supportingStatementEnabled ? (
              <Link href="/supporting-statement-generator" className="hover:text-amber-400 transition-colors">Supporting Statement · ₦10,000</Link>
            ) : null}
            {linkedInOptimiserEnabled ? (
              <Link href="/linkedin-profile-optimiser" className="hover:text-amber-400 transition-colors">LinkedIn Optimiser · ₦5,000</Link>
            ) : null}
            <Link href="/#faq" className="hover:text-amber-400 transition-colors">FAQ</Link>
            <Link href="/privacy" className="hover:text-amber-400 transition-colors">Privacy</Link>
            <Link href="/refund-policy" className="hover:text-amber-400 transition-colors">24-hour guarantee</Link>
            <button
              type="button"
              onClick={scrollToTop}
              className="inline-flex items-center gap-1 hover:text-amber-300 transition-colors"
            >
              <ArrowUp className="w-3.5 h-3.5" />
              Back to top
            </button>
          </div>
        </div>
        <p className="mt-6 text-xs text-slate-500">
          &copy; {new Date().getFullYear()} Next Chapter Technologies Ltd. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
