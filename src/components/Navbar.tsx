"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, ArrowRight, ChevronRight } from "lucide-react";
import SiteLogo from "@/components/SiteLogo";
import AuthPanel from "@/components/AuthPanel";

interface NavbarProps {
  onOpenPricingModal?: () => void;
  onOpenStudio?: () => void;
}

export default function Navbar({ onOpenPricingModal, onOpenStudio }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const pathname = usePathname();
  const showHome = pathname !== "/";

  useEffect(() => {
    void fetch("/api/auth/me", { credentials: "include" })
      .then((res) => res.json())
      .then((data) => setAccountEmail(data.loggedIn ? data.email : null))
      .catch(() => setAccountEmail(null));
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const navLinks = [
    ...(showHome ? [{ name: "Home", href: "/" }] : []),
    { name: "Builder", href: "/builder" },
    { name: "ATS CV Checker", href: "/ats-cv-checker" },
    { name: "Interview Preparation", href: "/interview-preparation" },
    { name: "How it works", href: showHome ? "/#how-it-works" : "#how-it-works" },
    { name: "Pricing", href: "/pricing" },
    { name: "FAQ", href: showHome ? "/#faq" : "#faq" },
  ];

  return (
    <>
      <header
        className={`site-header fixed top-[52px] left-0 right-0 z-50 transition-all duration-300 ${
          scrolled
            ? "bg-[#070b18]/85 backdrop-blur-md border-b border-white/10 shadow-2xl py-3"
            : "bg-transparent py-5"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            {/* Logo */}
            <Link href="/" className="flex items-center group" aria-label="Home">
              <SiteLogo className="group-hover:opacity-90 transition-opacity duration-300" />
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden lg:flex items-center gap-7">
              {navLinks.map((link) => (
                <a
                  key={link.name}
                  href={link.href}
                  className="text-sm font-medium text-slate-300 hover:text-white transition-colors duration-200 relative group py-1"
                >
                  {link.name}
                  <span className="absolute bottom-0 left-0 w-0 h-0.5 bg-amber-400 transition-all duration-300 group-hover:w-full rounded-full" />
                </a>
              ))}
            </nav>

            {/* CTA action buttons */}
            <div className="hidden sm:flex items-center gap-3">
              <button
                type="button"
                onClick={() => setLoginOpen(true)}
                className="px-3 py-2 rounded-xl text-sm font-semibold text-slate-200 border border-white/10 hover:border-amber-500/40"
              >
                {accountEmail ? "Account" : "Log in"}
              </button>
              <a
                href="/builder"
                onClick={onOpenStudio}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm text-white bg-amber-600 hover:bg-amber-500 transition-colors"
              >
                <span>Start building</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>

            {/* Mobile menu trigger */}
            <div className="flex items-center sm:hidden">
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                aria-label="Toggle menu"
                className="p-2 text-slate-300 hover:text-white rounded-lg bg-white/5 border border-white/10"
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>
      </header>

      {loginOpen ? (
        <div className="fixed inset-0 z-[80] bg-black/80 backdrop-blur-md p-4 pt-28">
          <div className="max-w-md mx-auto glass-panel rounded-2xl p-6 border border-white/10">
            <button type="button" onClick={() => setLoginOpen(false)} className="text-xs font-bold text-slate-300 mb-3">
              Close
            </button>
            {accountEmail ? (
              <p className="text-sm text-slate-300">Signed in as <strong className="text-white">{accountEmail}</strong></p>
            ) : (
              <AuthPanel
                title="Log in"
                nextPath={typeof window === "undefined" ? "/" : window.location.pathname + window.location.search}
                onAuthenticated={(email) => {
                  setAccountEmail(email);
                  setLoginOpen(false);
                }}
              />
            )}
          </div>
        </div>
      ) : null}

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 bg-black/80 backdrop-blur-xl pt-36 px-6 flex flex-col gap-6 sm:hidden animate-in fade-in duration-200">
          <nav className="flex flex-col gap-4">
            {navLinks.map((link) => (
              <a
                key={link.name}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="text-lg font-semibold text-slate-200 hover:text-amber-400 flex items-center justify-between py-2 border-b border-white/5"
              >
                <span>{link.name}</span>
                <ChevronRight className="w-4 h-4 text-slate-500" />
              </a>
            ))}
          </nav>

          <div className="mt-4 flex flex-col gap-3">
            <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-500/20 text-xs text-amber-300 flex items-center justify-between">
              <span>Weekly Pass: ₦5,000</span>
              <span className="font-bold text-white">Monthly: ₦20,000</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setLoginOpen(true);
              }}
              className="w-full py-3 rounded-xl font-bold text-center text-slate-100 border border-white/10"
            >
              {accountEmail ? "Account" : "Log in"}
            </button>
            <a
              href="/builder"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full py-3.5 rounded-xl font-bold text-center text-white bg-gradient-to-r from-amber-600 to-amber-500 shadow-xl shadow-amber-500/30 flex items-center justify-center gap-2"
            >
              <span>Start building</span>
            </a>
          </div>
        </div>
      )}
    </>
  );
}
