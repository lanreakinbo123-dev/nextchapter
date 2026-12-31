"use client";

import { Globe, Mail, MapPin, Phone } from "lucide-react";
import { CvData, CvTemplateId, isNewCvTemplate, visibleCustomSections } from "@/lib/cv-templates";
import { SAMPLE_CV_NEW } from "@/lib/sample-documents";
import {
  AccentSidebarPreview,
  ElegantPreview,
  ImpactPreview,
  RightRailPreview,
  TimelinePreview,
} from "@/components/CvPreviewNew";
import { cvContentChars } from "@/lib/page-fill";
import PageFillFrame from "@/components/PageFillFrame";

interface Props {
  data: CvData;
  template: CvTemplateId;
  accent?: string;
}

const contactRows = (d: CvData) =>
  [
    { icon: Phone, text: d.phone },
    { icon: Mail, text: d.email },
    { icon: Globe, text: d.website },
    { icon: MapPin, text: d.location },
  ].filter((r) => r.text);

const SideHead = ({ children }: { children: React.ReactNode }) => (
  <div className="text-[10px] font-bold tracking-[0.28em] text-slate-500 uppercase mb-1.5">{children}</div>
);

const MainHead = ({ children }: { children: React.ReactNode }) => (
  <div className="text-[11px] font-bold tracking-[0.28em] text-slate-600 uppercase mb-2">{children}</div>
);

const Band = ({ children }: { children: React.ReactNode }) => (
  <div className="bg-slate-100 text-slate-600 text-[10px] font-bold tracking-[0.28em] uppercase px-3 py-1.5 mb-2.5 mt-4 first:mt-0">
    {children}
  </div>
);

const CleanSection = ({ children }: { children: React.ReactNode }) => (
  <div className="mt-4 mb-2">
    <h3 className="text-[10px] font-bold tracking-[0.24em] text-slate-700 uppercase">{children}</h3>
    <div className="h-0.5 w-9 bg-emerald-600 mt-1" />
  </div>
);

const CompactHead = ({ children }: { children: React.ReactNode }) => (
  <div className="flex items-center gap-1.5 mt-3 mb-1.5">
    <span className="h-1.5 w-1.5 bg-emerald-500" />
    <h3 className="text-[9.5px] font-bold tracking-[0.2em] text-slate-700 uppercase">{children}</h3>
  </div>
);

const NavySidebarHead = ({ children, first }: { children: React.ReactNode; first?: boolean }) => (
  <div className={first ? "mt-0" : "mt-5"}>
    <div className="text-[10px] font-bold tracking-[0.18em] text-[#1D395D] uppercase">{children}</div>
    <div className="h-[2px] w-8 bg-[#C8A35E] mt-1.5 mb-2.5" />
  </div>
);

const SerifHead = ({ children }: { children: React.ReactNode }) => (
  <div className="font-serif text-[11px] font-bold tracking-[0.3em] text-slate-700 uppercase mb-2 mt-4 first:mt-0">
    {children}
  </div>
);

function SidebarT({ d }: { d: CvData }) {
  return (
    <div className="font-sans text-slate-800">
      <div className="pt-8 pb-4 text-center px-6">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-[0.3em] text-slate-700 uppercase">{d.fullName}</h1>
        <p className="mt-2 text-[11px] tracking-[0.35em] text-slate-400 uppercase">{d.title}</p>
      </div>
      <div className="mx-4 border-t border-slate-300" />
      <div className="grid grid-cols-[34%_66%] gap-4 min-h-[420px]">
        <div className="bg-slate-50 p-5 text-[10.5px] leading-relaxed">
          <SideHead>Contact</SideHead>
          {contactRows(d).map((r, i) => (
            <div key={i} className="flex items-center gap-2 py-0.5">
              <r.icon className="w-3 h-3 text-slate-400 shrink-0" />
              <span className="min-w-0">{r.text}</span>
            </div>
          ))}
          <div className="border-b border-dashed border-slate-300 my-3" />
          <SideHead>Skills</SideHead>
          <ul className="space-y-1">{d.skills.map((s, i) => <li key={i}>{s}</li>)}</ul>
          <div className="border-b border-dashed border-slate-300 my-3" />
          <SideHead>Education</SideHead>
          {d.education.map((e, i) => (
            <div key={i} className="mb-2.5">
              <div className="font-bold">{e.course}</div>
              <div className="font-semibold text-slate-700">{e.institution}</div>
              <div className="text-slate-500">{e.period}</div>
              {e.qualification && <div className="text-slate-600">{e.qualification}</div>}
            </div>
          ))}
          <div className="border-b border-dashed border-slate-300 my-3" />
          <SideHead>Certifications</SideHead>
          {d.certifications.map((c, i) => (
            <div key={i} className="mb-2">
              <div className="font-bold">{c.name}</div>
              <div className="text-slate-600">{c.org}</div>
              <div className="text-slate-500">{c.period}</div>
            </div>
          ))}
          {visibleCustomSections(d).map((section) => (
            <div key={section.heading}>
              <div className="border-b border-dashed border-slate-300 my-3" />
              <SideHead>{section.heading}</SideHead>
              <p>{section.content}</p>
            </div>
          ))}
        </div>
        <div className="p-5 text-[11px] leading-relaxed border-l border-slate-200">
          <MainHead>Profile</MainHead>
          <p className="mb-4">{d.profile}</p>
          <div className="border-b border-dashed border-slate-300 mb-3" />
          <MainHead>Work Experience</MainHead>
          {d.experience.map((j, i) => (
            <div key={i} className="mb-4">
              <h4 className="font-bold text-slate-900 text-[12px]">{j.title}</h4>
              <div className="flex items-center justify-between text-[10px] text-slate-500 mb-1">
                <span>{j.company}</span>
                <span>{j.period}</span>
              </div>
              <ul className="space-y-1 pl-4 list-disc text-slate-700">
                {j.bullets.map((b, bi) => <li key={bi}>{b}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function NavySidebarT({ d }: { d: CvData }) {
  const contacts = [d.email, d.phone, d.location, d.website].filter(Boolean);
  const eduMeta = (e: CvData["education"][number]) =>
    [e.institution, e.period, e.course ? e.qualification : ""].filter(Boolean).join(" · ");

  return (
    <div className="font-sans text-[#2F333A]">
      <div className="bg-[#1D395D] px-7 sm:px-9 pt-8 pb-6">
        <h1 className="text-[28px] sm:text-[32px] font-bold leading-tight text-white">{d.fullName}</h1>
        {d.title && <p className="mt-1.5 text-[13px] text-[#C5D4E6]">{d.title}</p>}
        <div className="h-[2.5px] w-9 bg-[#C8A35E] mt-3" />
        {contacts.length > 0 && (
          <div className="mt-3.5 flex flex-wrap gap-x-5 gap-y-1 text-[10.5px] text-[#B7C6D8]">
            {contacts.map((c, i) => (
              <span key={i}>{c}</span>
            ))}
          </div>
        )}
      </div>
      <div className="grid grid-cols-[36%_64%] gap-4 min-h-[480px]">
        <div className="bg-[#EFF3F7] px-5 py-6 text-[10.5px] leading-relaxed">
          <NavySidebarHead first>Education</NavySidebarHead>
          {d.education.map((e, i) => (
            <div key={i} className="mb-3.5">
              <div className="font-bold text-[11.5px] text-[#1F2933] leading-snug">{e.course || e.qualification}</div>
              {eduMeta(e) && <div className="text-slate-500 mt-0.5">{eduMeta(e)}</div>}
            </div>
          ))}
          <NavySidebarHead>Skills</NavySidebarHead>
          <ul className="space-y-1.5">
            {d.skills.map((s, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-[#1D395D] leading-none mt-[3px]">•</span>
                <span>{s}</span>
              </li>
            ))}
          </ul>
          <NavySidebarHead>Certifications</NavySidebarHead>
          {d.certifications.map((c, i) => (
            <div key={i} className="mb-3">
              <div className="font-bold text-[11px] text-[#1F2933]">{c.name}</div>
              <div className="text-slate-500">{[c.org, c.period].filter(Boolean).join(" · ")}</div>
            </div>
          ))}
          {visibleCustomSections(d).map((section) => (
            <div key={section.heading}>
              <NavySidebarHead>{section.heading}</NavySidebarHead>
              <p>{section.content}</p>
            </div>
          ))}
        </div>
        <div className="px-6 py-6 text-[11px] leading-relaxed">
          <NavySidebarHead first>Profile</NavySidebarHead>
          <p className="text-slate-700">{d.profile}</p>
          <NavySidebarHead>Experience</NavySidebarHead>
          {d.experience.map((j, i) => (
            <div key={i} className="mb-4">
              <div className="flex items-start justify-between gap-3">
                <h4 className="font-bold text-[#1F2933] text-[12px]">{j.title}</h4>
                <span className="text-[10px] text-slate-400 shrink-0 pt-0.5">{j.period}</span>
              </div>
              <div className="text-[10.5px] text-slate-500 mb-1.5">{j.company}</div>
              <ul className="space-y-1 pl-4 list-disc text-slate-700">
                {j.bullets.map((b, bi) => (
                  <li key={bi}>{b}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function NavyT({ d }: { d: CvData }) {
  return (
    <div className="font-sans text-slate-800">
      <div className="bg-[#17304C] text-center py-7 px-6">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-[0.25em] text-white uppercase">{d.fullName}</h1>
        <p className="mt-2 text-[11px] tracking-[0.3em] text-[#D9B45B] uppercase">{d.title}</p>
      </div>
      <div className="grid grid-cols-[33%_67%] gap-4 min-h-[420px]">
        <div className="p-5 text-[10.5px] leading-relaxed">
          <SideHead>Contact</SideHead>
          {contactRows(d).map((r, i) => (
            <div key={i} className="flex items-center gap-2 py-0.5">
              <span className="w-4 h-4 rounded-full bg-[#D9B45B]/25 text-[#8a6d2f] flex items-center justify-center shrink-0">
                <r.icon className="w-2.5 h-2.5" />
              </span>
              <span className="min-w-0">{r.text}</span>
            </div>
          ))}
          <div className="mt-4" />
          <SideHead>Skills</SideHead>
          <ul className="space-y-1.5">{d.skills.map((s, i) => <li key={i}>{s}</li>)}</ul>
          <div className="mt-4" />
          <SideHead>Education</SideHead>
          {d.education.map((e, i) => (
            <div key={i} className="mb-2">
              <div className="font-bold">{e.qualification || e.course}</div>
              <div className="text-slate-600">{e.institution}</div>
              <div className="text-slate-500">{e.period}</div>
            </div>
          ))}
          <div className="mt-4" />
          <SideHead>Certifications</SideHead>
          {d.certifications.map((c, i) => (
            <div key={i} className="mb-2">
              <div className="font-bold">{c.name}</div>
              <div className="text-slate-600">{c.org}</div>
              <div className="text-slate-500">{c.period}</div>
            </div>
          ))}
          {visibleCustomSections(d).map((section) => (
            <div key={section.heading} className="mt-4">
              <SideHead>{section.heading}</SideHead>
              <p>{section.content}</p>
            </div>
          ))}
        </div>
        <div className="p-5 text-[11px] leading-relaxed border-l border-slate-200">
          <MainHead>Summary</MainHead>
          <p className="mb-4">{d.profile}</p>
          <MainHead>Professional Experience</MainHead>
          {d.experience.map((j, i) => (
            <div key={i} className="mb-4">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-slate-900 text-[12px]">{j.title}</h4>
                <span className="text-[10px] text-slate-500">{j.period}</span>
              </div>
              <div className="text-[10px] italic text-slate-500 mb-1">{j.company}</div>
              <ul className="space-y-1 pl-4 list-disc text-slate-700">
                {j.bullets.map((b, bi) => <li key={bi}>{b}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SerifT({ d }: { d: CvData }) {
  return (
    <div className="text-slate-800">
      <div className="pt-8 pb-4 text-center px-6">
        <h1 className="font-serif text-3xl sm:text-4xl tracking-[0.25em] text-slate-900">{d.fullName.toUpperCase()}</h1>
      </div>
      <div className="mx-6 border-b border-slate-300 mb-5" />
      <div className="grid grid-cols-2 gap-8 px-6 min-h-[420px] text-[10.5px] leading-relaxed">
        <div>
          <SerifHead>Contact</SerifHead>
          {contactRows(d).map((r, i) => (
            <div key={i} className="flex items-center gap-2 py-0.5">
              <r.icon className="w-3 h-3 text-slate-400 shrink-0" />
              <span className="min-w-0">{r.text}</span>
            </div>
          ))}
          <SerifHead>Education</SerifHead>
          {d.education.map((e, i) => (
            <div key={i} className="mb-2.5">
              <div className="font-bold uppercase text-slate-800">{e.institution}</div>
              <div>{e.course}</div>
              <div className="text-slate-500">{e.period}</div>
              {e.qualification && <div className="text-slate-600">{e.qualification}</div>}
            </div>
          ))}
          <SerifHead>Skills</SerifHead>
          {d.skills.map((s, i) => (
            <div key={i} className="flex items-center gap-2 py-0.5">
              <span className="text-slate-400">→</span>
              <span>{s}</span>
            </div>
          ))}
          <SerifHead>Certification</SerifHead>
          {d.certifications.map((c, i) => (
            <div key={i} className="mb-2">
              <div className="font-bold">{c.name}</div>
              <div className="text-slate-600">{c.org}</div>
              <div className="text-slate-500">{c.period}</div>
            </div>
          ))}
          {visibleCustomSections(d).map((section) => (
            <div key={section.heading}>
              <SerifHead>{section.heading}</SerifHead>
              <p>{section.content}</p>
            </div>
          ))}
        </div>
        <div>
          <SerifHead>About Me</SerifHead>
          <p>{d.profile}</p>
          <SerifHead>Work Experience</SerifHead>
          {d.experience.map((j, i) => (
            <div key={i} className="mb-4">
              <h4 className="font-bold uppercase text-slate-900 text-[11px]">{j.title}</h4>
              <div className="text-slate-500 text-[10px] mb-1">{j.company} ({j.period})</div>
              <ul className="space-y-1 pl-4 list-disc text-slate-700">
                {j.bullets.map((b, bi) => <li key={bi}>{b}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function BandedT({ d }: { d: CvData }) {
  const leftJobs = d.experience.filter((_, i) => i % 2 === 0);
  const rightJobs = d.experience.filter((_, i) => i % 2 === 1);
  const jobBlock = (j: CvData["experience"][number], key: number) => (
    <div key={key} className="mb-4">
      <h4 className="font-bold text-slate-900 text-[11px]">{j.title}</h4>
      <div className="flex items-center justify-between mb-0.5">
        <span className="text-[10px] text-slate-600">{j.company}</span>
        <span className="text-[9px] font-bold text-slate-500">{j.period}</span>
      </div>
      <ul className="space-y-0.5 pl-3.5 list-disc text-slate-700 text-[9.5px] leading-relaxed">
        {j.bullets.map((b, bi) => <li key={bi}>{b}</li>)}
      </ul>
    </div>
  );
  return (
    <div className="font-sans text-slate-800 px-6 py-7">
      <h1 className="text-center text-2xl sm:text-3xl font-light tracking-[0.3em] text-slate-600 uppercase">{d.fullName}</h1>
      <p className="text-center text-[10px] tracking-[0.3em] text-slate-400 uppercase mt-1.5">{d.title}</p>

      <Band>Contact Info</Band>
      <div className="grid grid-cols-2 gap-2 text-[10.5px] mb-1">
        {contactRows(d).map((r, i) => (
          <div key={i} className="flex items-center gap-2">
            <r.icon className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span className="min-w-0">{r.text}</span>
          </div>
        ))}
      </div>

      <Band>Profile</Band>
      <p className="text-[10.5px] leading-relaxed">{d.profile}</p>

      <Band>Experience</Band>
      <div className="grid grid-cols-2 gap-6">
        <div>{leftJobs.map(jobBlock)}</div>
        <div>{rightJobs.map(jobBlock)}</div>
      </div>

      <div className="grid grid-cols-2 gap-6 mt-6">
        <div>
          <Band>Education</Band>
          {d.education.map((e, i) => (
            <div key={i} className="mb-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[10.5px] text-slate-800">{e.qualification} — {e.course}</span>
                <span className="text-[9px] font-bold text-slate-500">{e.period}</span>
              </div>
              <div className="text-[10px] text-slate-600">{e.institution}</div>
            </div>
          ))}
        </div>
        <div>
          <Band>Skill</Band>
          <ul className="space-y-1 text-[10px]">
            {d.skills.map((s, i) => (
              <li key={i} className="flex gap-1.5">
                <span className="text-slate-400">•</span>
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      {visibleCustomSections(d).map((section) => (
        <div key={section.heading}>
          <Band>{section.heading}</Band>
          <p className="text-[10.5px] leading-relaxed">{section.content}</p>
        </div>
      ))}
    </div>
  );
}

function CleanT({ d }: { d: CvData }) {
  return (
    <div className="font-sans text-slate-800 px-7 py-7">
      <div className="flex items-end justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{d.fullName}</h1>
          <p className="text-[11px] font-semibold text-emerald-700 tracking-wide uppercase mt-0.5">{d.title}</p>
        </div>
        <div className="text-[10px] text-slate-500 text-right leading-relaxed">
          <div>{d.phone}</div>
          <div>{d.email}</div>
          <div>{d.location}</div>
        </div>
      </div>
      <div className="h-px bg-slate-200 my-4" />

      <CleanSection>Profile</CleanSection>
      <p className="text-[10.5px] leading-relaxed">{d.profile}</p>

      <CleanSection>Core Skills</CleanSection>
      <ul className="columns-2 gap-6 text-[10.5px] list-disc pl-4 space-y-0.5">
        {d.skills.map((s, i) => <li key={i}>{s}</li>)}
      </ul>

      <CleanSection>Work Experience</CleanSection>
      {d.experience.map((j, i) => (
        <div key={i} className="mb-3">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-slate-900 text-[11.5px]">{j.title}</h4>
            <span className="text-[9.5px] font-bold text-slate-400">{j.period}</span>
          </div>
          <div className="text-[10px] text-slate-500 mb-1">{j.company}</div>
          <ul className="space-y-0.5 pl-4 list-disc text-[10.5px] text-slate-700">
            {j.bullets.map((b, bi) => <li key={bi}>{b}</li>)}
          </ul>
        </div>
      ))}

      <CleanSection>Education</CleanSection>
      {d.education.map((e, i) => (
        <div key={i} className="mb-2.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[11px] text-slate-900">{e.qualification} — {e.course}</span>
            <span className="text-[9.5px] font-bold text-slate-400">{e.period}</span>
          </div>
          <div className="text-[10.5px] text-slate-600">{e.institution}</div>
        </div>
      ))}

      <CleanSection>Certifications</CleanSection>
      {d.certifications.map((c, i) => (
        <div key={i} className="flex items-center justify-between text-[10.5px] mb-1">
          <span><span className="font-semibold text-slate-800">{c.name}</span> — {c.org}</span>
          <span className="text-slate-500">{c.period}</span>
        </div>
      ))}
      {visibleCustomSections(d).map((section) => (
        <div key={section.heading}>
          <CleanSection>{section.heading}</CleanSection>
          <p className="text-[10.5px] leading-relaxed">{section.content}</p>
        </div>
      ))}
    </div>
  );
}

function CompactT({ d }: { d: CvData }) {
  return (
    <div className="font-sans text-slate-800">
      <div className="h-1.5 bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600" />
      <div className="px-6 py-4">
        <h1 className="text-xl font-extrabold tracking-tight text-slate-900">{d.fullName}</h1>
        <p className="text-[10px] font-bold text-emerald-700 uppercase tracking-[0.22em]">{d.title}</p>
        <div className="flex flex-wrap gap-1.5 mt-2.5">
          {contactRows(d).map((r, i) => (
            <span key={i} className="inline-flex items-center gap-1 bg-slate-100 rounded px-2 py-0.5 text-[9.5px] text-slate-600">
              <r.icon className="w-2.5 h-2.5" />
              {r.text}
            </span>
          ))}
        </div>

        <CompactHead>Profile</CompactHead>
        <p className="text-[10px] leading-relaxed">{d.profile}</p>

        <CompactHead>Core Skills</CompactHead>
        <ul className="text-[10px] grid grid-cols-2 gap-x-4 gap-y-0.5">
          {d.skills.map((s, i) => (
            <li key={i} className="flex gap-1.5">
              <span className="text-emerald-600">▪</span>
              <span>{s}</span>
            </li>
          ))}
        </ul>

        <CompactHead>Work Experience</CompactHead>
        {d.experience.map((j, i) => (
          <div key={i} className="mb-3">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-slate-900 text-[11px]">{j.title}</h4>
              <span className="text-[9px] font-bold text-slate-400">{j.period}</span>
            </div>
            <div className="text-[9.5px] text-slate-500 mb-0.5">{j.company}</div>
            <ul className="space-y-0.5 pl-3.5 list-disc text-[9.5px] text-slate-700">
              {j.bullets.map((b, bi) => <li key={bi}>{b}</li>)}
            </ul>
          </div>
        ))}

        <CompactHead>Education</CompactHead>
        {d.education.map((e, i) => (
          <div key={i} className="flex items-center justify-between text-[10px] mb-1">
            <span><span className="font-semibold text-slate-800">{e.qualification} — {e.course}</span>, {e.institution}</span>
            <span className="text-slate-500">{e.period}</span>
          </div>
        ))}

        <CompactHead>Certifications</CompactHead>
        {d.certifications.map((c, i) => (
          <div key={i} className="flex items-center justify-between text-[10px] mb-1">
            <span><span className="font-semibold text-slate-800">{c.name}</span>, {c.org}</span>
            <span className="text-slate-500">{c.period}</span>
          </div>
        ))}
        {visibleCustomSections(d).map((section) => (
          <div key={section.heading}>
            <CompactHead>{section.heading}</CompactHead>
            <p className="text-[10px] leading-relaxed">{section.content}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function CvPreview({ data, template, accent }: Props) {
  const previewData =
    isNewCvTemplate(template) && data.fullName === "Amaka Okonkwo" && !data.customSections?.length ? SAMPLE_CV_NEW : data;
  let preview: React.ReactNode = null;
  switch (template) {
    case "navysidebar":
      preview = <NavySidebarT d={previewData} />;
      break;
    case "sidebar":
      preview = <SidebarT d={previewData} />;
      break;
    case "navy":
      preview = <NavyT d={previewData} />;
      break;
    case "serif":
      preview = <SerifT d={previewData} />;
      break;
    case "banded":
      preview = <BandedT d={previewData} />;
      break;
    case "clean":
      preview = <CleanT d={previewData} />;
      break;
    case "compact":
      preview = <CompactT d={previewData} />;
      break;
    case "impact":
      preview = <ImpactPreview d={previewData} accent={accent} />;
      break;
    case "elegant":
      preview = <ElegantPreview d={previewData} accent={accent} />;
      break;
    case "timeline":
      preview = <TimelinePreview d={previewData} accent={accent} />;
      break;
    case "accentsidebar":
      preview = <AccentSidebarPreview d={previewData} accent={accent} />;
      break;
    case "rightrail":
      preview = <RightRailPreview d={previewData} accent={accent} />;
      break;
  }
  return (
    <PageFillFrame charCount={cvContentChars(previewData)} kind="cv">
      <div className={`cv-document-text${accent ? " cv-accent-preview" : ""}`} style={accent ? ({ ["--cv-accent"]: accent } as React.CSSProperties) : undefined}>
        {preview}
      </div>
    </PageFillFrame>
  );
}
