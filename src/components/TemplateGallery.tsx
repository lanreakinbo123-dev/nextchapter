"use client";

import { useState } from "react";
import CvPreview from "@/components/CvPreview";
import LetterPreview from "@/components/LetterPreview";
import { CV_TEMPLATES, type CvTemplateId } from "@/lib/cv-templates";
import { LETTER_TEMPLATES, type LetterTemplateId } from "@/lib/letter-templates";
import { SAMPLE_COVER_LETTER, SAMPLE_CV } from "@/lib/sample-documents";

export default function TemplateGallery() {
  const [open, setOpen] = useState<
    | { kind: "cv"; id: CvTemplateId; name: string }
    | { kind: "letter"; id: LetterTemplateId; name: string }
    | null
  >(null);

  return (
    <div className="max-w-5xl mx-auto mb-8">
      <p className="text-center text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
        Template previews with sample content
      </p>
      <p className="text-center text-[11px] text-slate-400 mb-4">
        Sample names and details are fictitious. Click any template to view it full size.
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {CV_TEMPLATES.map((template) => (
          <button
            key={`cv-${template.id}`}
            type="button"
            onClick={() => setOpen({ kind: "cv", id: template.id, name: template.name })}
            className="text-left rounded-xl border border-white/10 bg-white overflow-hidden hover:border-amber-500/40"
          >
            <div className="h-36 overflow-hidden pointer-events-none scale-[0.42] origin-top-left w-[238%]">
              <CvPreview data={SAMPLE_CV} template={template.id} />
            </div>
            <div className="px-3 py-2 bg-[#0b1220] text-[11px] text-slate-200">
              CV · {template.name}
            </div>
          </button>
        ))}
        {LETTER_TEMPLATES.map((template) => (
          <button
            key={`letter-${template.id}`}
            type="button"
            onClick={() => setOpen({ kind: "letter", id: template.id, name: template.name })}
            className="text-left rounded-xl border border-white/10 bg-white overflow-hidden hover:border-amber-500/40"
          >
            <div className="h-36 overflow-hidden pointer-events-none scale-[0.42] origin-top-left w-[238%]">
              <LetterPreview data={SAMPLE_COVER_LETTER} template={template.id} />
            </div>
            <div className="px-3 py-2 bg-[#0b1220] text-[11px] text-slate-200">
              Cover letter · {template.name}
            </div>
          </button>
        ))}
      </div>

      {open && (
        <div className="fixed inset-0 z-[80] bg-black/80 backdrop-blur-md p-4 pt-20 overflow-y-auto">
          <div className="max-w-3xl mx-auto bg-white rounded-2xl shadow-2xl relative">
            <button
              type="button"
              onClick={() => setOpen(null)}
              className="absolute top-3 right-3 z-10 px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-900 text-white"
            >
              Close
            </button>
            <div className="p-3 text-xs font-bold text-slate-500">
              {open.kind === "cv" ? "Sample CV" : "Sample cover letter"} · {open.name} · fictitious preview
            </div>
            {open.kind === "cv" ? (
              <CvPreview data={SAMPLE_CV} template={open.id} />
            ) : (
              <LetterPreview data={SAMPLE_COVER_LETTER} template={open.id} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
