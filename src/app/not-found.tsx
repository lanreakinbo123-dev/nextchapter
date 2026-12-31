import type { Metadata } from "next";
import Link from "next/link";
import Footer from "@/components/Footer";
import InnerPageHeader from "@/components/InnerPageHeader";
import LayoutThemeBar from "@/components/LayoutThemeBar";

export const metadata: Metadata = {
  title: "Page not found | Next Chapter",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main className="min-h-screen bg-[#070b18] text-slate-100 flex flex-col">
      <LayoutThemeBar />
      <InnerPageHeader />
      <section className="flex-1 max-w-3xl mx-auto w-full px-4 py-16">
        <h1 className="text-3xl font-black text-white">Page not found</h1>
        <p className="mt-3 text-slate-300">That page is not available. You can return home and choose a document or tool.</p>
        <Link href="/" className="mt-6 inline-flex text-sm font-bold text-amber-400 hover:text-amber-300">
          Home
        </Link>
      </section>
      <Footer />
    </main>
  );
}
