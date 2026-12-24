"use client";

interface HowItWorksProps {
  onScrollToStudio: () => void;
}

export default function HowItWorks({ onScrollToStudio }: HowItWorksProps) {
  const steps = [
    {
      num: "1",
      title: "Choose a document",
      desc: "Pick a CV, cover letter, or personal statement.",
    },
    {
      num: "2",
      title: "Add your details",
      desc: "Choose your experience level, then fill in the form.",
    },
    {
      num: "3",
      title: "Pick a template",
      desc: "Select one of the six templates for your CV, cover letter, or personal statement.",
    },
    {
      num: "4",
      title: "Download",
      desc: "Pay once, then download PDF or Word. After Paystack you return here and the file starts automatically.",
    },
  ];

  return (
    <section id="how-it-works" className="py-16 sm:py-20 relative border-t border-white/5 scroll-mt-20">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
            Four simple steps
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {steps.map((step) => (
            <div key={step.num} className="rounded-2xl glass-panel p-5 border border-white/10">
              <div className="text-sm font-black text-amber-400 mb-2">Step {step.num}</div>
              <h3 className="text-lg font-bold text-white mb-2">{step.title}</h3>
              <p className="text-sm text-slate-300 leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 text-center">
          <button
            type="button"
            onClick={onScrollToStudio}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm text-white bg-amber-600 hover:bg-amber-500 transition-colors"
          >
            Start building
          </button>
        </div>
      </div>
    </section>
  );
}
