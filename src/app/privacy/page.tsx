import type { Metadata } from "next";
import Link from "next/link";
import Footer from "@/components/Footer";
import LayoutThemeBar from "@/components/LayoutThemeBar";
import SiteLogo from "@/components/SiteLogo";

export const metadata: Metadata = {
  title: "Privacy Policy | Next Chapter",
  description:
    "How Next Chapter collects and uses your name, email, phone, address, and CV content on nextchaptercv.com.",
};

const CONTACT_EMAIL = "mynextchapter4u@gmail.com";

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-[#070b18] text-slate-100 flex flex-col selection:bg-amber-500 selection:text-white">
      <LayoutThemeBar />
      <header className="site-header border-b border-white/10 bg-[#070b18]/85 backdrop-blur-md pt-[52px]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between gap-4">
          <Link href="/" className="inline-flex items-center">
            <SiteLogo />
          </Link>
          <Link
            href="/"
            className="text-sm font-medium text-slate-300 hover:text-amber-400 transition-colors"
          >
            Back to home
          </Link>
        </div>
      </header>

      <article className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <p className="text-sm font-semibold uppercase tracking-wider text-amber-400">
          Next Chapter
        </p>
        <h1 className="mt-2 text-3xl sm:text-4xl font-black tracking-tight text-white">
          Privacy Policy
        </h1>
        <p className="mt-3 text-sm text-slate-400">Last updated 24 December 2026</p>
        <p className="mt-6 text-base text-slate-300 leading-relaxed">
          This policy explains what information Next Chapter collects on{" "}
          <span className="text-white">nextchaptercv.com</span>, and how that
          information is used.
        </p>

        <section className="mt-10">
          <h2 className="text-xl font-bold text-white">What we collect</h2>
          <p className="mt-3 text-slate-300 leading-relaxed">
            When you build a document or create an account, we collect the
            details you enter:
          </p>
          <ul className="mt-4 space-y-2 text-slate-300 leading-relaxed list-disc pl-5">
            <li>Name</li>
            <li>Email</li>
            <li>Phone</li>
            <li>Address</li>
            <li>
              CV content, including cover letter and personal statement content
              you enter, CV files you upload for parsing or the free ATS check,
              job descriptions you paste for a paid CV matching analysis,
              supporting statement details you enter for a paid 7-day pass,
              and LinkedIn profile text or experience you enter for a paid LinkedIn pass. We never ask for a LinkedIn password
            </li>
          </ul>
        </section>

        <section className="mt-10">
          <h2 className="text-xl font-bold text-white">How we use it</h2>
          <p className="mt-3 text-slate-300 leading-relaxed">
            We use this information to generate your CVs, cover letters, and
            personal statements, to run free CV checks and interview preparation,
            to match a CV to a job description after payment,
            to generate supporting statements during an active 7-day pass,
            to optimise a LinkedIn profile during an active 7-day pass,
            and to let you log in to your account. Uploaded files are parsed on
            the server. Full CV text is not written to application logs.
          </p>
        </section>

        <section className="mt-10">
          <h2 className="text-xl font-bold text-white">Google sign-in</h2>
          <p className="mt-3 text-slate-300 leading-relaxed">
            If you continue with Google, we only request your name and email.
            The Google permissions used are <span className="text-white">openid</span>,{" "}
            <span className="text-white">email</span>, and{" "}
            <span className="text-white">profile</span>. Google sign-in is used
            for account login.
          </p>
        </section>

        <section className="mt-10">
          <h2 className="text-xl font-bold text-white">AI processing</h2>
          <p className="mt-3 text-slate-300 leading-relaxed">
            Document generation and interview preparation use a server-side AI
            provider. The default provider is OpenAI. API keys stay on the
            server. An experimental FreeAI provider is disabled by default and
            is not used for real user CVs.
          </p>
        </section>

        <section className="mt-10">
          <h2 className="text-xl font-bold text-white">Payments</h2>
          <p className="mt-3 text-slate-300 leading-relaxed">
            Payment information is handled by Paystack. Next Chapter does not
            store your card details.
          </p>
        </section>

        <section className="mt-10">
          <h2 className="text-xl font-bold text-white">Contact</h2>
          <p className="mt-3 text-slate-300 leading-relaxed">
            If you have a question about this privacy policy, email{" "}
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="text-amber-400 hover:text-amber-300 underline underline-offset-2"
            >
              {CONTACT_EMAIL}
            </a>
            .
          </p>
        </section>
      </article>

      <Footer />
    </main>
  );
}
