"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

export default function Faq() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  const faqs = [
    {
      q: "Can I download PDF and Word?",
      a: "Yes. After payment you can download a PDF or an editable Microsoft Word (.docx) file.",
    },
    {
      q: "How much does it cost?",
      a: "The weekly pass is ₦5,000. The monthly pass is ₦20,000. Both unlock CV, cover letter, and personal statement downloads. Paid plans include a 24-hour money-back guarantee. To claim, email mynextchapter4u@gmail.com within 24 hours of payment with your checkout email and Paystack reference.",
    },
    {
      q: "How do I pay?",
      a: "Pay with Paystack. After a successful payment you return to this site and the download starts automatically.",
    },
    {
      q: "What if I have little or no work experience?",
      a: "Choose No experience or Entry level, then add your education, NYSC, projects, and skills.",
    },
  ];

  return (
    <section id="faq" className="py-20 sm:py-28 relative scroll-mt-20">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
            FAQ
          </h2>
        </div>

        <div className="space-y-4">
          {faqs.map((faq, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={idx}
                className="rounded-2xl glass-panel border border-white/10 overflow-hidden transition-all duration-200"
              >
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="w-full p-5 sm:p-6 text-left flex items-center justify-between gap-4 hover:bg-white/[0.03] transition-colors"
                >
                  <span className="text-base sm:text-lg font-bold text-white leading-snug">
                    {faq.q}
                  </span>
                  <ChevronDown
                    className={`w-5 h-5 text-amber-400 shrink-0 transition-transform duration-300 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {isOpen && (
                  <div className="px-5 pb-6 sm:px-6 text-sm sm:text-base text-slate-300 leading-relaxed border-t border-white/5 pt-4">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
