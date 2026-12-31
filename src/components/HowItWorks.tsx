import Link from "next/link";

export default function HowItWorks() {
  const steps = [
    { num: "1", title: "Select a template", desc: "Pick a CV, cover letter, or statement layout that suits the application." },
    { num: "2", title: "Create your document", desc: "Answer one question at a time. You can start from scratch or upload a CV." },
    { num: "3", title: "Download and share", desc: "Review the preview, then download PDF or Word after you log in and pay." },
  ];

  return (
    <section id="how-it-works" className="py-16 sm:py-20 relative border-t border-white/5 scroll-mt-20">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight">Just three simple steps</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {steps.map((step) => (
            <div key={step.num} className="rounded-2xl glass-panel p-5 border border-white/10">
              <div className="text-sm font-black text-amber-400 mb-2">Step {step.num}</div>
              <h3 className="text-lg font-bold text-white mb-2">{step.title}</h3>
              <p className="text-sm text-slate-300 leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>
        <div className="mt-8 text-center">
          <Link href="/build/cv" className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm text-white bg-amber-600 hover:bg-amber-500">
            Create my CV
          </Link>
        </div>
      </div>
    </section>
  );
}
