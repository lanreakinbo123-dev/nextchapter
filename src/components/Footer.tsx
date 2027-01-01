"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUp } from "lucide-react";
import SiteLogo from "@/components/SiteLogo";
import { FACEBOOK_URL, INSTAGRAM_URL } from "@/lib/seo";

export default function Footer() {
  const [linkedInOptimiserEnabled, setLinkedInOptimiserEnabled] = useState(false);
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    void fetch("/api/service-config")
      .then((res) => res.json())
      .then((data) => {
        setLinkedInOptimiserEnabled(Boolean(data.linkedInOptimiser));
      })
      .catch(() => {
        setLinkedInOptimiserEnabled(false);
      });
  }, []);

  return (
    <footer className="border-t border-white/10 bg-[#05080e] text-slate-400 text-sm">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <Link href="/" className="inline-flex items-center">
              <SiteLogo className="site-logo-footer" />
            </Link>
            <div className="flex items-center gap-2">
              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="me noopener"
                aria-label="Next Chapter on Instagram"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-slate-300 transition-colors hover:border-amber-400/60 hover:text-amber-300"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
                  <circle cx="12" cy="12" r="3.6" />
                  <circle cx="17.2" cy="6.8" r="0.8" fill="currentColor" stroke="none" />
                </svg>
              </a>
              <a
                href={FACEBOOK_URL}
                target="_blank"
                rel="me noopener"
                aria-label="Next Chapter on Facebook"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-slate-300 transition-colors hover:border-amber-400/60 hover:text-amber-300"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="currentColor">
                  <path d="M14.2 8.2h2.3V5h-2.3c-2.5 0-4.2 1.7-4.2 4.3V11H8v3.2h2v6.3h3.3v-6.3h2.4l.5-3.2h-2.9V9.5c0-.8.4-1.3 1.4-1.3z" />
                </svg>
              </a>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-sm">
            <Link href="/builder" className="hover:text-amber-400 transition-colors">Builder</Link>
            <Link href="/pricing" className="hover:text-amber-400 transition-colors">₦5,000 / ₦20,000</Link>
            <Link href="/ats-cv-checker" className="hover:text-amber-400 transition-colors">ATS CV Checker</Link>
            <Link href="/interview-preparation" className="hover:text-amber-400 transition-colors">Interview Preparation</Link>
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
