"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import CvPreview from "@/components/CvPreview";
import LetterPreview from "@/components/LetterPreview";
import { CV_TEMPLATES, isNewCvTemplate, type CvTemplateId } from "@/lib/cv-templates";
import { LETTER_TEMPLATES, type LetterTemplateId } from "@/lib/letter-templates";
import { SAMPLE_COVER_LETTER, SAMPLE_CV, SAMPLE_CV_NEW } from "@/lib/sample-documents";

type Slide =
  | { kind: "cv"; id: CvTemplateId; name: string }
  | { kind: "letter"; id: LetterTemplateId; name: string };

const SLIDES: Slide[] = [
  ...CV_TEMPLATES.map((template) => ({ kind: "cv" as const, id: template.id, name: template.name })),
  ...LETTER_TEMPLATES.map((template) => ({ kind: "letter" as const, id: template.id, name: template.name })),
];

export default function TemplateGallery({ compact = false }: { compact?: boolean }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [open, setOpen] = useState<Slide | null>(null);
  const swipeStartX = useRef<number | null>(null);
  const swiped = useRef(false);
  const regionRef = useRef<HTMLDivElement>(null);

  const goTo = useCallback((next: number) => {
    setIndex((next + SLIDES.length) % SLIDES.length);
  }, []);

  const pause = () => setPaused(true);

  useEffect(() => {
    if (paused || open) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % SLIDES.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [paused, open]);

  useEffect(() => {
    const finishSwipe = (event: PointerEvent) => {
      const start = swipeStartX.current;
      swipeStartX.current = null;
      if (start == null) return;
      const delta = event.clientX - start;
      if (Math.abs(delta) < 40) return;
      swiped.current = true;
      goTo(index + (delta < 0 ? 1 : -1));
    };
    window.addEventListener("pointerup", finishSwipe);
    return () => window.removeEventListener("pointerup", finishSwipe);
  }, [goTo, index]);

  const slide = SLIDES[index];

  return (
    <div className={`max-w-5xl mx-auto ${compact ? "mb-0" : "mb-8"}`}>
      <p className="text-center text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
        Template previews with sample content
      </p>
      <p className="text-center text-[11px] text-slate-400 mb-4">
        Sample names and details are fictitious. Click the preview to view it full size.
      </p>

      <div
        ref={regionRef}
        className="relative"
        role="region"
        aria-roledescription="carousel"
        aria-label="CV and cover letter template previews"
        tabIndex={0}
        onMouseEnter={pause}
        onFocus={pause}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            pause();
            goTo(index - 1);
          }
          if (event.key === "ArrowRight") {
            event.preventDefault();
            pause();
            goTo(index + 1);
          }
        }}
        onPointerDown={(event) => {
          if (event.pointerType === "mouse" && event.button !== 0) return;
          pause();
          swiped.current = false;
          swipeStartX.current = event.clientX;
        }}
        onPointerCancel={() => {
          swipeStartX.current = null;
        }}
      >
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            aria-label="Previous template"
            onClick={() => {
              pause();
              goTo(index - 1);
            }}
            className="shrink-0 w-10 h-10 rounded-full bg-white/10 border border-white/15 text-white hover:bg-amber-600 flex items-center justify-center"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => {
              if (swiped.current) {
                swiped.current = false;
                return;
              }
              pause();
              setOpen(slide);
            }}
            className="flex-1 text-left rounded-2xl border border-white/10 bg-white overflow-hidden hover:border-amber-500/40"
            aria-label={`View ${slide.kind === "cv" ? "CV" : "Cover letter"} template ${slide.name} full size`}
          >
            <div className={`${compact ? "h-[180px] sm:h-[220px]" : "h-[280px] sm:h-[360px]"} overflow-hidden pointer-events-none bg-white`}>
              <div className="origin-top-left scale-[0.55] sm:scale-[0.62] w-[182%] sm:w-[162%]">
                {slide.kind === "cv" ? (
                  <CvPreview data={isNewCvTemplate(slide.id) ? SAMPLE_CV_NEW : SAMPLE_CV} template={slide.id} />
                ) : (
                  <LetterPreview data={SAMPLE_COVER_LETTER} template={slide.id} />
                )}
              </div>
            </div>
            <div className="px-4 py-3 bg-[#0b1220] text-sm text-slate-200">
              {slide.kind === "cv" ? "CV" : "Cover letter"} · {slide.name}
              <span className="ml-2 text-[11px] text-slate-400">
                {index + 1} / {SLIDES.length}
              </span>
            </div>
          </button>

          <button
            type="button"
            aria-label="Next template"
            onClick={() => {
              pause();
              goTo(index + 1);
            }}
            className="shrink-0 w-10 h-10 rounded-full bg-white/10 border border-white/15 text-white hover:bg-amber-600 flex items-center justify-center"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2" role="tablist" aria-label="Template slides">
          {SLIDES.map((item, slideIndex) => (
            <button
              key={`${item.kind}-${item.id}`}
              type="button"
              role="tab"
              aria-selected={slideIndex === index}
              aria-label={`Show ${item.name}`}
              onClick={() => {
                pause();
                setIndex(slideIndex);
              }}
              className={`h-2.5 rounded-full transition-all ${
                slideIndex === index ? "w-6 bg-amber-500" : "w-2.5 bg-white/25 hover:bg-white/50"
              }`}
            />
          ))}
        </div>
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
              <CvPreview data={isNewCvTemplate(open.id) ? SAMPLE_CV_NEW : SAMPLE_CV} template={open.id} />
            ) : (
              <LetterPreview data={SAMPLE_COVER_LETTER} template={open.id} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
