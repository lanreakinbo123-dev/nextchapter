"use client";

import { Mail, MapPin, Phone } from "lucide-react";
import { LetterData, LetterTemplateId, letterParagraphs } from "@/lib/letter-templates";
import {
  AccentSidebarLetter,
  ElegantLetter,
  ImpactLetter,
  NavySidebarLetter,
  RightRailLetter,
  TimelineLetter,
} from "@/components/LetterPreviewNew";
import { letterContentChars } from "@/lib/page-fill";
import PageFillFrame from "@/components/PageFillFrame";

interface Props {
  data: LetterData;
  template: LetterTemplateId;
  accent?: string;
}

const contactLines = (d: LetterData) =>
  [
    { icon: MapPin, text: d.address },
    { icon: Phone, text: d.phone },
    { icon: Mail, text: d.email },
  ].filter((row) => row.text);

function Body({ data, className }: { data: LetterData; className?: string }) {
  const paragraphs = letterParagraphs(data);
  if (!paragraphs.length) {
    return <p className={className}>Generate a document to preview it here.</p>;
  }
  return (
    <div className={className}>
      {paragraphs.map((paragraph, index) => (
        <p key={index} className="mb-3 last:mb-0 whitespace-pre-wrap">
          {paragraph}
        </p>
      ))}
    </div>
  );
}

function SidebarLetter({ d }: { d: LetterData }) {
  return (
    <div className="font-sans text-slate-800">
      <div className="grid grid-cols-[34%_66%] gap-4 min-h-[480px]">
        <div className="bg-slate-50 p-5 text-[10.5px] leading-relaxed">
          <h1 className="text-lg font-semibold tracking-[0.18em] text-slate-700 uppercase leading-snug">{d.fullName}</h1>
          <div className="mt-3 space-y-1.5">
            {contactLines(d).map((row, index) => (
              <div key={index} className="flex items-start gap-2 py-0.5">
                <row.icon className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                <span className="min-w-0">{row.text}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="p-5 text-[11px] leading-relaxed border-l border-slate-200">
          <Body data={d} />
        </div>
      </div>
    </div>
  );
}

function NavyLetter({ d }: { d: LetterData }) {
  return (
    <div className="font-sans text-slate-800">
      <div className="bg-[#17304C] text-center py-7 px-6">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-[0.25em] text-white uppercase">{d.fullName}</h1>
        <div className="mt-3 space-y-0.5 text-[11px] tracking-[0.08em] text-[#D9B45B]">
          {d.address && <div>{d.address}</div>}
          {d.phone && <div>{d.phone}</div>}
          {d.email && <div>{d.email}</div>}
        </div>
      </div>
      <div className="px-7 py-6 text-[11.5px] leading-relaxed min-h-[420px]">
        <Body data={d} />
      </div>
    </div>
  );
}

function SerifLetter({ d }: { d: LetterData }) {
  return (
    <div className="text-slate-800">
      <div className="pt-8 pb-3 text-center px-6">
        <h1 className="font-serif text-3xl sm:text-4xl tracking-[0.25em] text-slate-900">{d.fullName.toUpperCase()}</h1>
        <div className="mt-3 space-y-0.5 font-serif text-[12px] text-slate-600">
          {d.address && <div>{d.address}</div>}
          {d.phone && <div>{d.phone}</div>}
          {d.email && <div>{d.email}</div>}
        </div>
      </div>
      <div className="mx-6 border-b border-slate-300 mb-5" />
      <div className="px-8 pb-8 font-serif text-[12px] leading-relaxed min-h-[420px]">
        <Body data={d} />
      </div>
    </div>
  );
}

function BandedLetter({ d }: { d: LetterData }) {
  return (
    <div className="font-sans text-slate-800 px-6 py-7">
      <h1 className="text-center text-2xl sm:text-3xl font-light tracking-[0.3em] text-slate-600 uppercase">{d.fullName}</h1>
      <div className="mt-3 text-center text-[11px] text-slate-500 space-y-0.5">
        {d.address && <div>{d.address}</div>}
        {d.phone && <div>{d.phone}</div>}
        {d.email && <div>{d.email}</div>}
      </div>
      <div className="bg-slate-100 h-2 mt-5 mb-4" />
      <Body data={d} className="text-[11px] leading-relaxed" />
    </div>
  );
}

function CleanLetter({ d }: { d: LetterData }) {
  return (
    <div className="font-sans text-slate-800 px-7 py-7">
      <h1 className="text-2xl font-bold text-slate-900">{d.fullName}</h1>
      <div className="mt-1.5 text-[11px] text-slate-500 leading-relaxed">
        {d.address && <div>{d.address}</div>}
        {d.phone && <div>{d.phone}</div>}
        {d.email && <div>{d.email}</div>}
      </div>
      <div className="h-px bg-slate-200 my-4" />
      <div className="h-0.5 w-9 bg-emerald-600 mb-4" />
      <Body data={d} className="text-[11.5px] leading-relaxed" />
    </div>
  );
}

function CompactLetter({ d }: { d: LetterData }) {
  return (
    <div className="font-sans text-slate-800">
      <div className="h-1.5 bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600" />
      <div className="px-6 py-4">
        <h1 className="text-xl font-extrabold tracking-tight text-slate-900">{d.fullName}</h1>
        <div className="mt-1.5 text-[10.5px] text-slate-600 leading-relaxed">
          {d.address && <div>{d.address}</div>}
          {d.phone && <div>{d.phone}</div>}
          {d.email && <div>{d.email}</div>}
        </div>
        <div className="h-px bg-slate-200 my-3" />
        <Body data={d} className="text-[10.5px] leading-relaxed" />
      </div>
    </div>
  );
}

export default function LetterPreview({ data, template, accent }: Props) {
  let preview: React.ReactNode = null;
  switch (template) {
    case "navysidebar":
      preview = <NavySidebarLetter data={data} />;
      break;
    case "impact":
      preview = <ImpactLetter data={data} accent={accent} />;
      break;
    case "elegant":
      preview = <ElegantLetter data={data} accent={accent} />;
      break;
    case "timeline":
      preview = <TimelineLetter data={data} />;
      break;
    case "accentsidebar":
      preview = <AccentSidebarLetter data={data} accent={accent} />;
      break;
    case "rightrail":
      preview = <RightRailLetter data={data} />;
      break;
    case "sidebar":
      preview = <SidebarLetter d={data} />;
      break;
    case "navy":
      preview = <NavyLetter d={data} />;
      break;
    case "serif":
      preview = <SerifLetter d={data} />;
      break;
    case "banded":
      preview = <BandedLetter d={data} />;
      break;
    case "clean":
      preview = <CleanLetter d={data} />;
      break;
    case "compact":
      preview = <CompactLetter d={data} />;
      break;
  }
  return (
    <PageFillFrame charCount={letterContentChars(data)} kind="letter">
      <div className={`cv-document-text${accent ? " cv-accent-preview" : ""}`} style={accent ? ({ ["--cv-accent"]: accent } as React.CSSProperties) : undefined}>
        {preview}
      </div>
    </PageFillFrame>
  );
}
