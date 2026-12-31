"use client";

import { LetterData, letterHeadline, letterParagraphs } from "@/lib/letter-templates";
import { splitName } from "@/lib/cv-template-helpers";

function Body({ data }: { data: LetterData }) {
  const paragraphs = letterParagraphs(data);
  const headline = letterHeadline(data);
  return (
    <div className="text-[11px] leading-relaxed">
      {data.documentType === "cover_letter" ? <p className="mb-3 text-slate-500">31 December 2026</p> : null}
      {headline ? <p className="mb-3 font-semibold">{headline}</p> : null}
      {paragraphs.map((paragraph, index) => (
        <p key={index} className="mb-3 last:mb-0 whitespace-pre-wrap">
          {paragraph}
        </p>
      ))}
    </div>
  );
}

function Contacts({ data, className = "" }: { data: LetterData; className?: string }) {
  return (
    <div className={`text-[10px] text-slate-600 space-y-0.5 ${className}`}>
      {[data.phone, data.email, data.website, data.address].filter(Boolean).map((line) => (
        <div key={line}>{line}</div>
      ))}
    </div>
  );
}

export function NavySidebarLetter({ data }: { data: LetterData }) {
  return (
    <div className="font-sans text-slate-800">
      <div className="bg-[#1D395D] px-6 py-5 text-white">
        <h1 className="text-2xl font-bold">{data.fullName}</h1>
        {data.title ? <p className="mt-1 text-[11px] text-[#C5D4E6]">{data.title}</p> : null}
        <div className="mt-2 h-[2px] w-9 bg-[#C8A35E]" />
      </div>
      <div className="grid grid-cols-[32%_68%] gap-4 min-h-[480px]">
        <div className="bg-[#EFF3F7] p-4">
          <Contacts data={data} />
        </div>
        <div className="p-5">
          <Body data={data} />
        </div>
      </div>
    </div>
  );
}

export function ImpactLetter({ data, accent = "#2563EB" }: { data: LetterData; accent?: string }) {
  return (
    <div className="bg-white px-6 py-6 font-sans text-slate-800">
      <h1 className="text-[24px] font-black uppercase">{data.fullName}</h1>
      {data.title ? (
        <p className="mt-1 text-[11px] font-semibold" style={{ color: accent }}>
          {data.title}
        </p>
      ) : null}
      <Contacts data={data} className="mt-2" />
      <div className="mt-4 h-[2.5px] bg-slate-900" />
      <div className="mt-4">
        <Body data={data} />
      </div>
    </div>
  );
}

export function ElegantLetter({ data, accent = "#B08D57" }: { data: LetterData; accent?: string }) {
  const { first, last } = splitName(data.fullName);
  return (
    <div className="bg-[#F7F3EC] px-6 py-7 font-sans text-slate-800">
      <div className="text-center">
        <h1 className="text-[20px] tracking-[0.34em] uppercase">
          <span className="font-light">{first}</span> <span className="font-bold">{last}</span>
        </h1>
        {data.title ? <p className="mt-2 text-[10px] tracking-[0.28em] uppercase text-slate-500">{data.title}</p> : null}
        <div className="mt-3 h-px w-full" style={{ background: accent }} />
      </div>
      <div className="mt-4 grid grid-cols-[30%_70%] gap-4">
        <div className="pr-4">
          <Contacts data={data} />
        </div>
        <div className="pl-4 border-l border-slate-300">
          <Body data={data} />
        </div>
      </div>
    </div>
  );
}

export function TimelineLetter({ data }: { data: LetterData }) {
  const { first, last } = splitName(data.fullName);
  return (
    <div className="bg-[#F3F4F6] px-6 py-6 font-sans text-slate-800">
      <div className="flex justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-black uppercase leading-[0.95]">
            {first}
            <br />
            {last || first}
          </h1>
          {data.title ? <p className="mt-2 text-[10px] tracking-[0.2em] uppercase text-slate-500">{data.title}</p> : null}
        </div>
        <Contacts data={data} className="text-right" />
      </div>
      <div className="relative my-4 h-px bg-slate-300">
        <span className="absolute left-0 top-0 h-px w-10 bg-slate-800" />
      </div>
      <Body data={data} />
    </div>
  );
}

export function AccentSidebarLetter({ data, accent = "#C8A35E" }: { data: LetterData; accent?: string }) {
  const { first, last } = splitName(data.fullName);
  return (
    <div className="grid min-h-[560px] grid-cols-[32%_68%] gap-4 bg-white font-sans text-slate-800">
      <aside className="bg-[#F3F4F6] px-4 py-6">
        <h1 className="text-[20px] leading-tight">
          <span className="font-light">{first}</span>
          <br />
          <span className="font-bold">{last || first}</span>
        </h1>
        {data.title ? <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-slate-500">{data.title}</p> : null}
        <div className="mt-3 h-px w-12" style={{ background: accent }} />
        <Contacts data={data} className="mt-4" />
      </aside>
      <div className="px-5 py-6">
        <Body data={data} />
      </div>
    </div>
  );
}

export function RightRailLetter({ data }: { data: LetterData }) {
  const { first, last } = splitName(data.fullName);
  return (
    <div className="bg-[#F3F4F6] px-6 py-6 font-sans text-slate-800">
      <div className="grid grid-cols-[70%_30%] gap-4">
        <div className="pr-5">
          <h1 className="text-[28px] font-black uppercase leading-[0.92]">
            {first}
            <br />
            {last || first}
          </h1>
          {data.title ? <p className="mt-2 text-[11px] text-slate-600">{data.title}</p> : null}
          <div className="mt-5">
            <Body data={data} />
          </div>
        </div>
        <div className="border-l border-slate-800 pl-4">
          <Contacts data={data} />
        </div>
      </div>
    </div>
  );
}
