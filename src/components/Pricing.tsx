"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import confetti from "canvas-confetti";
import {
  Check,
  Zap,
  Sparkles,
  ShieldCheck,
  CreditCard,
  Building,
  Smartphone,
  Lock,
  ArrowRight,
  Download,
  CheckCircle2,
  X,
  RefreshCw,
} from "lucide-react";
import AuthPanel, { clearAuthResume, readAuthResume } from "@/components/AuthPanel";

interface PricingProps {
  onScrollToStudio: () => void;
}

export default function Pricing({ onScrollToStudio }: PricingProps) {
  const [selectedPlan, setSelectedPlan] = useState<"weekly" | "monthly">("monthly");
  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [checkoutPlan, setCheckoutPlan] = useState<"weekly" | "monthly">("monthly");

  // Checkout form states
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"paystack" | "flutterwave" | "transfer">("paystack");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [needsAuth, setNeedsAuth] = useState(false);

  useEffect(() => {
    const resume = readAuthResume();
    if (resume?.path !== "/pricing" || resume.action !== "checkout") return;
    void fetch("/api/auth/me", { credentials: "include" })
      .then((res) => res.json())
      .then((data) => {
        if (!data.loggedIn) return;
        clearAuthResume();
        if (data.email) setEmail(data.email);
        setCheckoutModalOpen(true);
      })
      .catch(() => undefined);
  }, []);

  const handleOpenCheckout = async (plan: "weekly" | "monthly") => {
    setCheckoutPlan(plan);
    setIsSuccess(false);
    setErrorMsg("");
    try {
      const res = await fetch("/api/auth/me", { credentials: "include" });
      const data = await res.json();
      if (!data.loggedIn) {
        setNeedsAuth(true);
        return;
      }
      if (data.email) setEmail(data.email);
    } catch {
      setNeedsAuth(true);
      return;
    }
    setCheckoutModalOpen(true);
  };

  const handleProcessPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email) {
      setErrorMsg("Please enter your full name and email address.");
      return;
    }

    setIsProcessing(true);
    setErrorMsg("");

    try {
      const res = await fetch("/api/payments/initialize", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan: checkoutPlan,
          email,
          payload: { fullName: name, source: "pricing" },
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.authorizationUrl) {
        throw new Error(data.error || "Paystack checkout could not be started.");
      }
      window.location.href = data.authorizationUrl;
    } catch (err: any) {
      setIsProcessing(false);
      setErrorMsg(err.message || "Failed to open Paystack. Please try again.");
    }
  };

  return (
    <section id="pricing" className="py-20 sm:py-28 relative scroll-mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
            Simple pricing
          </h1>
          <p className="mt-3 text-base text-slate-300">
            Weekly pass ₦5,000. Monthly pass ₦20,000. Both unlock PDF and Word downloads for CVs, cover letters, and personal statements.
          </p>
        </div>

        {/* Pricing Cards Grid */}
        <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch">
          {/* Weekly Pass Card */}
          <div className="rounded-2xl glass-panel p-6 sm:p-8 border border-white/10 hover:border-amber-500/30 transition-all flex flex-col justify-between relative group">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-sm font-bold uppercase tracking-wider text-slate-400">
                  Sprint Pass
                </span>
                <span className="text-xs px-2.5 py-1 rounded bg-white/10 text-slate-300 font-medium">
                  7-Day Access
                </span>
              </div>

              <h3 className="text-2xl font-bold text-white mb-2">Weekly Pass</h3>
              <p className="text-xs sm:text-sm text-slate-300 mb-6">
                Ideal for active job hunters with immediate deadlines or upcoming graduate trainee submissions.
              </p>

              {/* Price */}
              <div className="flex items-baseline gap-2 mb-6 pb-6 border-b border-white/10">
                <span className="text-4xl sm:text-5xl font-extrabold text-white">₦5,000</span>
                <span className="text-sm text-slate-400 font-medium">/ week</span>
              </div>

              {/* Features list */}
              <div className="space-y-3.5">
                {[
                  "Unlimited AI CV & Resume Generations",
                  "Unlimited Targeted Cover Letters",
                  "Academic & Scholarship Personal Statement Generator",
                  "Dual Instant Download: PDF & MS Word (.docx)",
                  "ATS Keyword Matcher & Score Gauge",
                  "NYSC & Nigerian University Grade Templates",
                  "Cancel Anytime in 1 Click",
                ].map((feat, idx) => (
                  <div key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-200">
                    <Check className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-8 pt-4">
              <button
                type="button"
                onClick={() => handleOpenCheckout("weekly")}
                className="w-full py-3.5 rounded-xl font-bold text-sm text-slate-200 hover:text-white glass-panel hover:bg-white/10 border border-white/20 hover:border-amber-500/50 transition-all flex items-center justify-center gap-2 active:scale-95"
              >
                <span>Get Weekly Pass (₦5,000)</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Monthly Pro Card (Best Value) */}
          <div className="rounded-2xl glass-panel-elevated p-6 sm:p-8 border-2 border-amber-500/60 shadow-2xl shadow-amber-500/10 flex flex-col justify-between relative group">
            {/* Best Value badge */}
            <div className="absolute -top-3.5 right-6 px-3 py-1 rounded-full bg-gradient-to-r from-amber-500 to-amber-500 text-white text-[11px] font-black uppercase tracking-wider shadow-lg flex items-center gap-1">
              <Zap className="w-3 h-3 fill-white" />
              <span>Most Popular • 30-Day Access</span>
            </div>

            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-sm font-bold uppercase tracking-wider text-amber-400">
                  Full Career Accelerator
                </span>
                <span className="text-xs px-2.5 py-1 rounded bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30">
                  30-Day Access
                </span>
              </div>

              <h3 className="text-2xl font-bold text-white mb-2">Monthly Pro</h3>
              <p className="text-xs sm:text-sm text-slate-300 mb-6">
                Best for comprehensive job hunts, multiple company customizations, and study abroad scholarship rounds.
              </p>

              {/* Price */}
              <div className="flex items-baseline gap-2 mb-6 pb-6 border-b border-white/10">
                <span className="text-4xl sm:text-5xl font-extrabold text-white">₦20,000</span>
                <span className="text-sm text-slate-400 font-medium">/ month</span>
              </div>

              {/* Features list */}
              <div className="space-y-3.5">
                {[
                  "Everything in Weekly Pass",
                  "30 Days of Continuous AI Tailoring & Updates",
                  "Tailor Resumes for 50+ Unique Job Postings",
                  "UK Chevening, Commonwealth & Canadian Visa Templates",
                  "Priority AI Generation Speed & Advanced Formatting",
                  "Export Unlimited Editable .docx & Printable PDFs",
                  "WhatsApp Career Community & Feedback Access",
                  "24-hour money-back guarantee",
                ].map((feat, idx) => (
                  <div key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-100 font-medium">
                    <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-8 pt-4">
              <button
                type="button"
                onClick={() => handleOpenCheckout("monthly")}
                className="w-full py-4 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-amber-600 via-amber-500 to-amber-500 shadow-xl shadow-amber-500/40 hover:shadow-amber-500/60 hover:brightness-110 transition-all flex items-center justify-center gap-2 border border-amber-300/40 active:scale-95"
              >
                <Sparkles className="w-4 h-4 text-amber-200" />
                <span>Get Monthly Pro (₦20,000)</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <div className="text-center mt-2.5 text-[11px] text-slate-400">
                Supported: Nigerian Debit Cards, Bank Transfer & USSD
              </div>
            </div>
          </div>
        </div>

        <div className="max-w-4xl mx-auto mt-8 grid grid-cols-1 md:grid-cols-2 gap-4">
          <Link href="/build/statement-of-purpose" className="rounded-2xl glass-panel p-6 border border-white/10 hover:border-amber-500/40">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-300">7-day pass</p>
            <h2 className="mt-2 text-xl font-bold text-white">Statement of Purpose (Student Visa)</h2>
            <p className="mt-2 text-sm text-slate-300">₦10,000 for 7 days. Fill the form free. Generating and downloading needs this pass. Weekly and Monthly passes do not unlock it.</p>
          </Link>
          <Link href="/linkedin-profile-optimiser" className="rounded-2xl glass-panel p-6 border border-white/10 hover:border-amber-500/40">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-300">7-day pass</p>
            <h2 className="mt-2 text-xl font-bold text-white">LinkedIn Profile Optimiser</h2>
            <p className="mt-2 text-sm text-slate-300">₦5,000 for 7 days. A separate pass from the CV Weekly Pass.</p>
          </Link>
        </div>

        {/* Security / Payment method reassurance */}
        <div className="mt-12 text-center text-xs text-slate-400 flex flex-wrap items-center justify-center gap-6">
          <span className="flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-amber-400" /> 256-Bit Bank-Grade Encryption
          </span>
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-amber-400" /> Paystack & Flutterwave Verified
          </span>
          <span className="flex items-center gap-1.5">
            <Building className="w-3.5 h-3.5 text-amber-400" /> Instant Bank Transfer / USSD Supported
          </span>
        </div>
      </div>

      {needsAuth ? (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 pt-20 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md glass-panel rounded-2xl p-6 border border-white/10">
            <button type="button" onClick={() => setNeedsAuth(false)} className="text-xs font-bold text-slate-300 mb-3">
              Close
            </button>
            <AuthPanel
              title="Log in before payment"
              nextPath="/pricing"
              resumeAction="checkout"
              onAuthenticated={(accountEmail) => {
                setEmail(accountEmail);
                setNeedsAuth(false);
                setCheckoutModalOpen(true);
              }}
            />
          </div>
        </div>
      ) : null}

      {/* Checkout Modal Simulation */}
      {checkoutModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 pt-20 bg-black/80 backdrop-blur-md animate-fade-in">
          <div className="w-full max-w-lg glass-panel-elevated rounded-2xl p-6 sm:p-8 border border-amber-500/40 relative shadow-2xl">
            {/* Close button */}
            <button
              onClick={() => setCheckoutModalOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-lg bg-white/5"
            >
              <X className="w-5 h-5" />
            </button>

            {!isSuccess ? (
              <form onSubmit={handleProcessPayment} className="space-y-4">
                <div className="flex items-center gap-2.5 mb-2">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white">Subscribe to Next Chapter</h3>
                    <p className="text-xs text-slate-400">Instant activation for Nigerian youth</p>
                  </div>
                </div>

                {/* Plan Selector inside modal */}
                <div className="grid grid-cols-2 gap-3 p-1.5 rounded-xl bg-black/40 border border-white/10">
                  <button
                    type="button"
                    onClick={() => setCheckoutPlan("weekly")}
                    className={`py-2 px-3 rounded-lg text-xs font-bold transition-all ${
                      checkoutPlan === "weekly"
                        ? "bg-amber-600 text-white shadow-md"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    Weekly: ₦5,000
                  </button>
                  <button
                    type="button"
                    onClick={() => setCheckoutPlan("monthly")}
                    className={`py-2 px-3 rounded-lg text-xs font-bold transition-all ${
                      checkoutPlan === "monthly"
                        ? "bg-amber-600 text-white shadow-md"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    Monthly: ₦20,000 (Best)
                  </button>
                </div>

                {/* Order Summary box */}
                <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-500/20 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold text-amber-300">
                      {checkoutPlan === "monthly" ? "Monthly Pro Subscription" : "Weekly Sprint Pass"}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Unlimited CVs, Cover Letters & Personal Statements (PDF & Word)
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-extrabold text-white">
                      {checkoutPlan === "monthly" ? "₦20,000" : "₦5,000"}
                    </div>
                    <div className="text-[10px] text-amber-400">NGN / Nigerian Naira</div>
                  </div>
                </div>

                {/* Form fields */}
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Babatunde Adekunle"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. babatunde@email.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500"
                  />
                </div>

                {/* Payment Gateway method */}
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Select Nigerian Payment Method
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod("paystack")}
                      className={`p-2 rounded-xl text-xs font-bold border transition-all text-center ${
                        paymentMethod === "paystack"
                          ? "border-amber-500 bg-amber-500/20 text-white"
                          : "border-white/10 bg-white/5 text-slate-400"
                      }`}
                    >
                      <CreditCard className="w-4 h-4 mx-auto mb-1 text-amber-400" />
                      Paystack Card
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod("flutterwave")}
                      className={`p-2 rounded-xl text-xs font-bold border transition-all text-center ${
                        paymentMethod === "flutterwave"
                          ? "border-amber-500 bg-amber-500/20 text-white"
                          : "border-white/10 bg-white/5 text-slate-400"
                      }`}
                    >
                      <Smartphone className="w-4 h-4 mx-auto mb-1 text-amber-400" />
                      Flutterwave
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod("transfer")}
                      className={`p-2 rounded-xl text-xs font-bold border transition-all text-center ${
                        paymentMethod === "transfer"
                          ? "border-amber-500 bg-amber-500/20 text-white"
                          : "border-white/10 bg-white/5 text-slate-400"
                      }`}
                    >
                      <Building className="w-4 h-4 mx-auto mb-1 text-amber-400" />
                      Bank Transfer
                    </button>
                  </div>
                </div>

                {errorMsg && (
                  <div className="p-2.5 rounded-lg bg-red-900/40 border border-red-500/40 text-red-300 text-xs">
                    {errorMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isProcessing}
                  className="w-full py-3.5 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-amber-600 via-amber-500 to-amber-500 shadow-xl shadow-amber-500/30 hover:brightness-110 active:scale-95 transition-all flex items-center justify-center gap-2 border border-amber-400/40 disabled:opacity-60"
                >
                  {isProcessing ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin text-amber-200" />
                      <span>Connecting to Gateway...</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4 text-amber-200" />
                      <span>
                        Pay {checkoutPlan === "monthly" ? "₦20,000" : "₦5,000"} with Paystack
                      </span>
                    </>
                  )}
                </button>

                <p className="text-[10px] text-center text-slate-400">
                  Instant activation. 24-hour money-back guarantee: email mynextchapter4u@gmail.com within 24 hours with your Paystack reference.
                </p>
              </form>
            ) : (
              <div className="text-center py-6 space-y-4">
                <div className="w-16 h-16 rounded-full bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center mx-auto text-amber-300">
                  <CheckCircle2 className="w-9 h-9" />
                </div>
                <h3 className="text-2xl font-black text-white">Subscription Activated!</h3>
                <p className="text-sm text-slate-300 max-w-sm mx-auto">
                  Welcome to Next Chapter {checkoutPlan === "monthly" ? "Monthly Pro" : "Weekly Pass"}. Your account ({email}) is now unlocked for unlimited AI CV, Cover Letter, and Personal Statement exports in PDF & MS Word.
                </p>
                <div className="pt-2">
                  <button
                    onClick={() => {
                      setCheckoutModalOpen(false);
                      onScrollToStudio();
                    }}
                    className="w-full py-3.5 rounded-xl font-bold text-sm text-white bg-amber-600 hover:bg-amber-500 shadow-lg shadow-amber-600/30 transition-all flex items-center justify-center gap-2"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Launch AI Studio Now</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
