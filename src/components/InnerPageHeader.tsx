"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, Menu, X } from "lucide-react";
import SiteLogo from "@/components/SiteLogo";

const LINKS = [
  { name: "Home", href: "/" },
  { name: "Builder", href: "/builder" },
  { name: "Pricing", href: "/pricing" },
  { name: "ATS CV Checker", href: "/ats-cv-checker" },
  { name: "Interview preparation", href: "/interview-preparation" },
];

export default function InnerPageHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="site-header border-b border-white/10 bg-[#070b18]/85 backdrop-blur-md pt-[52px]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between gap-4">
        <Link href="/" className="inline-flex items-center" aria-label="Home">
          <SiteLogo />
        </Link>
        <nav className="hidden md:flex items-center gap-5">
          {LINKS.map((link) => (
            <Link key={link.name} href={link.href} className="text-sm font-medium text-slate-300 hover:text-amber-400">
              {link.name}
            </Link>
          ))}
        </nav>
        <button
          type="button"
          className="md:hidden p-2 text-slate-300 hover:text-white rounded-lg bg-white/5 border border-white/10"
          aria-label="Toggle menu"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>
      {open ? (
        <nav className="md:hidden px-4 pb-4 flex flex-col gap-2">
          {LINKS.map((link) => (
            <Link
              key={link.name}
              href={link.href}
              onClick={() => setOpen(false)}
              className="text-base font-semibold text-slate-200 hover:text-amber-400 flex items-center justify-between py-2 border-b border-white/5"
            >
              <span>{link.name}</span>
              <ChevronRight className="w-4 h-4 text-slate-500" />
            </Link>
          ))}
        </nav>
      ) : null}
    </header>
  );
}
