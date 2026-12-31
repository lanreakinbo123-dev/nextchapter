import type { Metadata } from "next";
import Link from "next/link";
import Footer from "@/components/Footer";
import LayoutThemeBar from "@/components/LayoutThemeBar";
import SiteLogo from "@/components/SiteLogo";

export const metadata: Metadata = {
  title: "24-hour money-back guarantee | Next Chapter",
  description: "How to claim the Next Chapter 24-hour money-back guarantee.",
};

const CONTACT_EMAIL = "mynextchapter4u@gmail.com";

export default function RefundPolicyPage() {
  return (
    <main className="min-h-screen bg-[#070b18] text-slate-100 flex flex-col">
      <LayoutThemeBar />
      <header className="site-header border-b border-white/10 bg-[#070b18]/85 backdrop-blur-md pt-[52px]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between gap-4">
          <Link href="/" className="inline-flex items-center">
            <SiteLogo />
          </Link>
          <Link href="/" className="text-sm font-medium text-slate-300 hover:text-amber-400">
            Back to home
          </Link>
        </div>
      </header>
      <article className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-12">
        <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white">24-hour money-back guarantee</h1>
        <p className="mt-4 text-slate-300 leading-relaxed">
          Paid Weekly Pass, Monthly Pro, Job Description CV Matcher, Supporting Statement Generator, and LinkedIn Profile Optimiser purchases include a 24-hour money-back guarantee.
        </p>
        <h2 className="mt-8 text-xl font-bold text-white">How to claim</h2>
        <p className="mt-3 text-slate-300 leading-relaxed">
          Email{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-amber-400 underline underline-offset-2">
            {CONTACT_EMAIL}
          </a>{" "}
          within 24 hours of payment. Include the email used at checkout and your Paystack transaction reference. If the claim is valid, Next Chapter will refund the payment through Paystack.
        </p>
      </article>
      <Footer />
    </main>
  );
}
