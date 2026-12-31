"use client";

import type { CvData } from "@/lib/cv-templates";
import { visibleCustomSections } from "@/lib/cv-templates";
import {
  achievementItems,
  findCustomSection,
  headlineSpecialisms,
  languageRows,
  leftoverCustomSections,
  referenceBlocks,
  splitName,
} from "@/lib/cv-template-helpers";

const DEFAULT_ACCENT: Record<string, string> = {
  impact: "#2563EB",
  elegant: "#B08D57",
  timeline: "#1F2937",
  accentsidebar: "#C8A35E",
  rightrail: "#111827",
};

function accentOf(template: string, accent?: string) {
  return accent || DEFAULT_ACCENT[template] || "#C8A35E";
}

function Icon({ d, className = "w-3 h-3" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d={d} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const ICONS = {
  phone: "M6.5 3.5h3l1.2 3-1.8 1.2a12 12 0 0 0 6.4 6.4L16.5 12l3 1.2v3A2 2 0 0 1 17.6 18 14.5 14.5 0 0 1 6 6.4 2 2 0 0 1 6.5 3.5Z",
  email: "M4 6h16v12H4z M4 7l8 6 8-6",
  pin: "M12 21s6-5.2 6-10a6 6 0 1 0-12 0c0 4.8 6 10 6 10Z M12 11.2a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2Z",
  link: "M9 12a4 4 0 0 1 0-5.6l1.8-1.8a4 4 0 0 1 5.6 5.6L15 11.6 M15 12a4 4 0 0 1 0 5.6l-1.8 1.8a4 4 0 1 1-5.6-5.6L9 12.4",
  calendar: "M7 4v3 M17 4v3 M5 8h14 M6 6h12a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Z",
};

function ContactBits({ d, accent }: { d: CvData; accent: string }) {
  const rows = [
    { icon: ICONS.phone, text: d.phone },
    { icon: ICONS.email, text: d.email },
    { icon: ICONS.link, text: d.website },
    { icon: ICONS.pin, text: d.location },
  ].filter((row) => row.text);
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1 text-[9.5px] text-slate-600">
      {rows.map((row) => (
        <span key={row.text} className="inline-flex min-w-0 max-w-full items-center gap-1">
          <span style={{ color: accent }}>
            <Icon d={row.icon} />
          </span>
          <span className="min-w-0">{row.text}</span>
        </span>
      ))}
    </div>
  );
}

function ImpactHead({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-3 mb-2">
      <h3 className="text-[10px] font-bold tracking-[0.16em] uppercase text-slate-900">{children}</h3>
      <div className="h-[2.5px] bg-slate-900 mt-1" />
    </div>
  );
}

export function ImpactPreview({ d, accent }: { d: CvData; accent?: string }) {
  const colour = accentOf("impact", accent);
  const languages = languageRows(d);
  const achievements = achievementItems(d);
  const extras = leftoverCustomSections(d, ["Languages", "Language", "Awards", "Award", "Achievement", "Achievements"]);
  return (
    <div className="bg-white text-slate-800 px-6 py-6 font-sans">
      <h1 className="text-[26px] font-black tracking-wide uppercase leading-none">{d.fullName}</h1>
      <p className="mt-1.5 text-[11px] font-semibold" style={{ color: colour }}>
        {headlineSpecialisms(d)}
      </p>
      <div className="mt-2">
        <ContactBits d={d} accent={colour} />
      </div>
      <div className="mt-4 grid grid-cols-[60%_40%] gap-5">
        <div>
          <ImpactHead>Summary</ImpactHead>
          <p className="text-[10.5px] leading-relaxed">{d.profile}</p>
          <ImpactHead>Experience</ImpactHead>
          {d.experience.map((job, index) => (
            <div key={`${job.title}-${index}`} className={index ? "border-t border-dashed border-slate-300 pt-2.5 mt-2.5" : ""}>
              <h4 className="text-[12px] font-bold text-slate-900">{job.title}</h4>
              <div className="text-[10.5px] font-semibold" style={{ color: colour }}>
                {job.company}
              </div>
              <div className="mt-0.5 flex flex-wrap gap-3 text-[9px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Icon d={ICONS.calendar} />
                  {job.period}
                </span>
                {d.location ? (
                  <span className="inline-flex items-center gap-1">
                    <Icon d={ICONS.pin} />
                    {d.location}
                  </span>
                ) : null}
              </div>
              <ul className="mt-1 list-disc pl-4 text-[10px] leading-relaxed">
                {job.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div>
          {achievements.length ? (
            <>
              <ImpactHead>Key Achievements</ImpactHead>
              {achievements.map((item) => (
                <div key={item.title} className="mb-2">
                  <div className="text-[10.5px] font-bold">{item.title}</div>
                  {item.detail ? <p className="text-[10px] leading-relaxed">{item.detail}</p> : null}
                </div>
              ))}
            </>
          ) : null}
          <ImpactHead>Skills</ImpactHead>
          <div className="flex flex-wrap gap-1.5">
            {d.skills.map((skill) => (
              <span key={skill} className="border border-slate-800 px-1.5 py-0.5 text-[9px] underline decoration-slate-400">
                {skill}
              </span>
            ))}
          </div>
          <ImpactHead>Education</ImpactHead>
          {d.education.map((item) => (
            <div key={`${item.course}-${item.institution}`} className="mb-2 text-[10px]">
              <div className="font-bold">{item.course}</div>
              <div>{item.institution}</div>
              <div className="text-slate-500">{[item.qualification, item.period].filter(Boolean).join(" · ")}</div>
            </div>
          ))}
          <ImpactHead>Training / Courses</ImpactHead>
          {d.certifications.map((item) => (
            <div key={item.name} className="mb-1.5 text-[10px]">
              <div className="font-bold">{item.name}</div>
              <div className="text-slate-500">{[item.org, item.period].filter(Boolean).join(" · ")}</div>
            </div>
          ))}
          {languages.length ? (
            <>
              <ImpactHead>Languages</ImpactHead>
              {languages.map((item) => (
                <div key={item.name} className="mb-1.5">
                  <div className="flex justify-between text-[10px]">
                    <span className="font-semibold">{item.name}</span>
                    <span className="text-slate-500">{item.level}</span>
                  </div>
                  <div className="mt-0.5 flex gap-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <span key={i} className="h-1.5 w-3 rounded-sm" style={{ background: i < item.score ? colour : "#E5E7EB" }} />
                    ))}
                  </div>
                </div>
              ))}
            </>
          ) : null}
          {extras.map((section) => (
            <div key={section.heading}>
              <ImpactHead>{section.heading}</ImpactHead>
              <p className="text-[10px] leading-relaxed">{section.content}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ElegantPreview({ d, accent }: { d: CvData; accent?: string }) {
  const colour = accentOf("elegant", accent);
  const { first, last } = splitName(d.fullName);
  const extras = leftoverCustomSections(d, []);
  return (
    <div className="bg-[#F7F3EC] text-slate-800 px-6 py-7 font-sans">
      <div className="text-center">
        <h1 className="text-[22px] tracking-[0.38em] uppercase">
          <span className="font-light">{first}</span> <span className="font-bold">{last}</span>
        </h1>
        <p className="mt-2 text-[10px] tracking-[0.32em] uppercase text-slate-500">{d.title}</p>
        <div className="mt-3 h-px w-full" style={{ background: colour }} />
      </div>
      <div className="mt-4 grid grid-cols-[30%_70%] gap-4">
        <div className="pr-4 text-[10px] leading-relaxed">
          <h3 className="text-[10px] tracking-[0.24em] uppercase font-semibold mb-2">Contact</h3>
          <ContactBits d={d} accent={colour} />
          <div className="my-3 h-px bg-slate-300" />
          <h3 className="text-[10px] tracking-[0.24em] uppercase font-semibold mb-2">Education</h3>
          {d.education.map((item) => (
            <div key={`${item.course}-${item.institution}`} className="mb-2">
              <div className="font-semibold">{item.course}</div>
              <div>{item.institution}</div>
              <div className="text-slate-500">{item.period}</div>
            </div>
          ))}
          <h3 className="text-[10px] tracking-[0.24em] uppercase font-semibold mb-2 mt-3">Skills</h3>
          <ul className="space-y-0.5">
            {d.skills.map((skill) => (
              <li key={skill}>{skill}</li>
            ))}
          </ul>
          {d.certifications.length ? (
            <>
              <h3 className="text-[10px] tracking-[0.24em] uppercase font-semibold mb-2 mt-3">Certifications</h3>
              {d.certifications.map((item) => (
                <div key={item.name} className="mb-1.5">
                  <div className="font-semibold">{item.name}</div>
                  <div className="text-slate-500">{item.org}</div>
                </div>
              ))}
            </>
          ) : null}
        </div>
        <div className="pl-4 border-l border-slate-300 text-[10.5px] leading-relaxed">
          <h3 className="text-[10px] tracking-[0.24em] uppercase font-semibold mb-2">Profile</h3>
          <p>{d.profile}</p>
          <h3 className="text-[10px] tracking-[0.24em] uppercase font-semibold mb-2 mt-4">Work Experience</h3>
          {d.experience.map((job) => (
            <div key={`${job.title}-${job.company}`} className="mb-3">
              <h4 className="uppercase font-bold tracking-wide">{job.title}</h4>
              <div className="text-[9.5px] text-slate-500">
                {[job.company, d.location, job.period].filter(Boolean).join(" | ")}
              </div>
              <ul className="mt-1 list-disc pl-4">
                {job.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            </div>
          ))}
          {extras.map((section) => (
            <div key={section.heading} className="mt-3">
              <h3 className="text-[10px] tracking-[0.24em] uppercase font-semibold mb-1">{section.heading}</h3>
              <p>{section.content}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function TimelineRule({ colour }: { colour: string }) {
  return (
    <div className="relative my-3 h-px bg-slate-300">
      <span className="absolute left-0 top-0 h-px w-10" style={{ background: colour }} />
    </div>
  );
}

export function TimelinePreview({ d, accent }: { d: CvData; accent?: string }) {
  const colour = accentOf("timeline", accent);
  const { first, last } = splitName(d.fullName);
  const awards = findCustomSection(d, ["Awards", "Award", "Achievement", "Achievements"]);
  const references = referenceBlocks(d);
  const extras = leftoverCustomSections(d, ["Awards", "Award", "Achievement", "Achievements", "References", "Reference", "Referees"]);
  return (
    <div className="bg-[#F3F4F6] text-slate-800 px-6 py-6 font-sans">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-black uppercase leading-[0.95]">
            {first}
            <br />
            {last || first}
          </h1>
          <p className="mt-2 text-[10px] tracking-[0.22em] uppercase text-slate-500">{d.title}</p>
        </div>
        <ContactBits d={d} accent={colour} />
      </div>
      <TimelineRule colour={colour} />
      <h3 className="text-[11px] font-bold tracking-[0.18em] uppercase">About Me</h3>
      <p className="mt-1 text-[10.5px] leading-relaxed">{d.profile}</p>
      <TimelineRule colour={colour} />
      <h3 className="text-[11px] font-bold tracking-[0.18em] uppercase">Experience</h3>
      {d.experience.map((job) => (
        <div key={`${job.title}-${job.period}`} className="mt-2 grid grid-cols-[22%_78%] gap-3">
          <div className="text-[10px] font-semibold text-slate-600">{job.period.replace("—", "–")}</div>
          <div>
            <h4 className="text-[11px] font-bold uppercase">{job.title}</h4>
            <div className="text-[10px] text-slate-500">{job.company}</div>
            <ul className="mt-1 list-disc pl-4 text-[10px] leading-relaxed">
              {job.bullets.map((bullet) => (
                <li key={bullet}>{bullet}</li>
              ))}
            </ul>
          </div>
        </div>
      ))}
      <TimelineRule colour={colour} />
      <div className="grid grid-cols-2 gap-5">
        <div>
          <h3 className="text-[11px] font-bold tracking-[0.18em] uppercase">Education</h3>
          {d.education.map((item) => (
            <div key={`${item.course}-${item.period}`} className="mt-2 grid grid-cols-[34%_66%] gap-2 text-[10px]">
              <div className="font-semibold text-slate-600">{item.period}</div>
              <div>
                <div className="font-bold">{item.course}</div>
                <div>{item.institution}</div>
              </div>
            </div>
          ))}
        </div>
        <div>
          <h3 className="text-[11px] font-bold tracking-[0.18em] uppercase">Expertise</h3>
          <ul className="mt-2 space-y-1 text-[10px]">
            {d.skills.map((skill) => (
              <li key={skill}>
                <div className="flex justify-between">
                  <span>{skill}</span>
                </div>
                <div className="mt-0.5 h-1.5 bg-slate-200">
                  <div className="h-1.5 w-4/5" style={{ background: colour }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
      {(awards || d.certifications.length || references.length) && (
        <>
          <TimelineRule colour={colour} />
          <div className="grid grid-cols-2 gap-5">
            <div>
              <h3 className="text-[11px] font-bold tracking-[0.18em] uppercase">Achievement</h3>
              {awards ? <p className="mt-1 text-[10px] leading-relaxed">{awards.content}</p> : null}
              {d.certifications.map((item) => (
                <p key={item.name} className="mt-1 text-[10px]">
                  {item.name} · {item.org}
                </p>
              ))}
            </div>
            {references.length ? (
              <div>
                <h3 className="text-[11px] font-bold tracking-[0.18em] uppercase">Reference</h3>
                <div className="mt-1 grid grid-cols-2 gap-4 text-[10px]">
                  {references.slice(0, 2).map((block) => (
                    <p key={block} className="min-w-0">{block}</p>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </>
      )}
      {extras.map((section) => (
        <div key={section.heading}>
          <TimelineRule colour={colour} />
          <h3 className="text-[11px] font-bold tracking-[0.18em] uppercase">{section.heading}</h3>
          <p className="mt-1 text-[10.5px] leading-relaxed">{section.content}</p>
        </div>
      ))}
    </div>
  );
}

export function AccentSidebarPreview({ d, accent }: { d: CvData; accent?: string }) {
  const colour = accentOf("accentsidebar", accent);
  const { first, last } = splitName(d.fullName);
  const languages = languageRows(d);
  const awards = findCustomSection(d, ["Awards", "Award"]);
  const references = referenceBlocks(d);
  const extras = leftoverCustomSections(d, ["Languages", "Language", "Awards", "Award", "References", "Reference", "Referees"]);
  return (
    <div className="bg-white text-slate-800 font-sans grid grid-cols-[32%_68%] gap-4 min-h-[640px]">
      <aside className="bg-[#F3F4F6] px-4 py-6 flex flex-col">
        <h1 className="text-[22px] leading-tight">
          <span className="font-light">{first}</span>
          <br />
          <span className="font-bold">{last || first}</span>
        </h1>
        <p className="mt-1 text-[10px] tracking-[0.18em] uppercase text-slate-500">{d.title}</p>
        <div className="mt-3 h-px w-12" style={{ background: colour }} />
        <h3 className="mt-4 text-[10px] font-bold tracking-[0.18em] uppercase">Profile</h3>
        <dl className="mt-1 text-[10px] space-y-0.5">
          <div>
            <dt className="inline text-slate-500">Name: </dt>
            <dd className="inline">{d.fullName}</dd>
          </div>
          {languages.length ? (
            <div>
              <dt className="inline text-slate-500">Languages: </dt>
              <dd className="inline">{languages.map((item) => item.name).join(", ")}</dd>
            </div>
          ) : null}
        </dl>
        <h3 className="mt-4 text-[10px] font-bold tracking-[0.18em] uppercase">Contact</h3>
        <div className="mt-1 space-y-1.5 text-[10px]">
          {[
            { icon: ICONS.phone, text: d.phone },
            { icon: ICONS.email, text: d.email },
            { icon: ICONS.link, text: d.website },
            { icon: ICONS.pin, text: d.location },
          ]
            .filter((row) => row.text)
            .map((row) => (
              <div key={row.text} className="flex items-center gap-2">
                <span className="inline-flex h-5 w-5 items-center justify-center text-white" style={{ background: colour }}>
                  <Icon d={row.icon} className="w-3 h-3" />
                </span>
                <span className="min-w-0">{row.text}</span>
              </div>
            ))}
        </div>
        <h3 className="mt-4 text-[10px] font-bold tracking-[0.18em] uppercase">Skills</h3>
        <ul className="mt-1 space-y-0.5 text-[10px]">
          {d.skills.map((skill) => (
            <li key={skill} className="flex gap-1.5">
              <span style={{ color: colour }}>•</span>
              {skill}
            </li>
          ))}
        </ul>
        {d.certifications.length ? (
          <>
            <h3 className="mt-4 text-[10px] font-bold tracking-[0.18em] uppercase">Certifications</h3>
            {d.certifications.map((item) => (
              <p key={item.name} className="mt-1 text-[10px]">
                {item.name}
              </p>
            ))}
          </>
        ) : null}
        {awards ? (
          <div className="mt-auto bg-[#2B2F36] text-white px-3 py-3">
            <h3 className="text-[10px] font-bold tracking-[0.18em] uppercase">Awards</h3>
            <p className="mt-1 text-[10px] leading-relaxed">{awards.content}</p>
          </div>
        ) : null}
      </aside>
      <div className="px-5 py-6">
        <h3 className="text-[11px] font-bold tracking-[0.18em] uppercase">About Me</h3>
        <p className="mt-1 text-[10.5px] leading-relaxed">{d.profile}</p>
        <h3 className="mt-4 text-[11px] font-bold tracking-[0.18em] uppercase">Work Experience</h3>
        <div className="relative mt-2 pl-4 border-l border-slate-300">
          {d.experience.map((job) => (
            <div key={`${job.title}-${job.period}`} className="relative mb-3">
              <span className="absolute -left-[21px] top-1 h-2.5 w-1.5" style={{ background: colour }} />
              <div className="flex items-start justify-between gap-2">
                <h4 className="text-[11px] font-bold uppercase">{job.title}</h4>
                <span className="text-[9px] text-slate-500 shrink-0">{job.period}</span>
              </div>
              <div className="text-[10px] italic text-slate-500">
                {[job.company, d.location].filter(Boolean).join(", ")}
              </div>
              <ul className="mt-1 list-disc pl-4 text-[10px] leading-relaxed">
                {job.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <h3 className="mt-3 text-[11px] font-bold tracking-[0.18em] uppercase">Education</h3>
        <div className="mt-2 grid grid-cols-2 gap-4">
          {d.education.map((item, index) => (
            <div key={`${item.course}-${item.institution}`} className={`text-[10px] ${index % 2 ? "pl-3 border-l border-slate-300" : "pr-3"}`}>
              <div className="font-bold">{item.course}</div>
              <div>{item.institution}</div>
              <div className="text-slate-500">{item.period}</div>
            </div>
          ))}
        </div>
        {references.length ? (
          <>
            <h3 className="mt-4 text-[11px] font-bold tracking-[0.18em] uppercase">Reference</h3>
            <div className="mt-2 grid grid-cols-3 gap-4 text-[9.5px]">
              {references.slice(0, 3).map((block) => (
                <p key={block} className="min-w-0">{block}</p>
              ))}
            </div>
          </>
        ) : null}
        {extras.map((section) => (
          <div key={section.heading} className="mt-3">
            <h3 className="text-[11px] font-bold tracking-[0.18em] uppercase">{section.heading}</h3>
            <p className="mt-1 text-[10.5px] leading-relaxed">{section.content}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function RightRailPreview({ d, accent }: { d: CvData; accent?: string }) {
  const colour = accentOf("rightrail", accent);
  const { first, last } = splitName(d.fullName);
  const references = referenceBlocks(d);
  const extras = leftoverCustomSections(d, ["References", "Reference", "Referees"]);
  return (
    <div className="bg-[#F3F4F6] text-slate-800 px-6 py-6 font-sans">
      <div className="grid grid-cols-[70%_30%] gap-4">
        <div className="pr-5">
          <h1 className="text-[30px] font-black uppercase leading-[0.92]">
            {first}
            <br />
            {last || first}
          </h1>
          <p className="mt-2 text-[11px] text-slate-600">{d.title}</p>
          <h3 className="mt-5 text-[11px] font-bold tracking-[0.16em] uppercase">Profile</h3>
          <p className="mt-1 text-[10.5px] leading-relaxed">{d.profile}</p>
          <h3 className="mt-4 text-[11px] font-bold tracking-[0.16em] uppercase">Experience</h3>
          {d.experience.map((job, index) => (
            <div key={`${job.title}-${index}`} className={index ? "border-t border-slate-300 pt-2.5 mt-2.5" : "mt-2"}>
              <div className="flex items-start justify-between gap-2">
                <h4 className="text-[11px] font-bold uppercase underline">{job.title}</h4>
                <span className="text-[9px] text-slate-500">{job.period}</span>
              </div>
              <div className="text-[10px] text-slate-500">
                {[job.company, d.location].filter(Boolean).join(" / ")}
              </div>
              <ul className="mt-1 list-disc pl-4 text-[10px] leading-relaxed">
                {job.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            </div>
          ))}
          {extras.map((section) => (
            <div key={section.heading} className="mt-3">
              <h3 className="text-[11px] font-bold tracking-[0.16em] uppercase">{section.heading}</h3>
              <p className="mt-1 text-[10.5px] leading-relaxed">{section.content}</p>
            </div>
          ))}
        </div>
        <div className="relative pl-5 border-l border-slate-800">
          <div className="absolute -left-[11px] top-0 bg-black text-white px-1 py-2 space-y-3">
            <Icon d={ICONS.pin} className="w-3.5 h-3.5" />
            <Icon d={ICONS.phone} className="w-3.5 h-3.5" />
            <Icon d={ICONS.email} className="w-3.5 h-3.5" />
          </div>
          <div className="space-y-2 text-[10px]">
            {d.location ? (
              <div>
                <div className="font-bold tracking-wide">ADDRESS</div>
                <div>{d.location}</div>
              </div>
            ) : null}
            {d.phone ? (
              <div>
                <div className="font-bold tracking-wide">PHONE</div>
                <div>{d.phone}</div>
              </div>
            ) : null}
            {d.email ? (
              <div>
                <div className="font-bold tracking-wide">E-MAIL</div>
                <div>{d.email}</div>
              </div>
            ) : null}
          </div>
          <h3 className="mt-4 text-[11px] font-bold tracking-[0.16em] uppercase">Education</h3>
          {d.education.map((item) => (
            <div key={`${item.course}-${item.institution}`} className="mt-1.5 text-[10px]">
              <div className="font-bold">{item.course}</div>
              <div>{item.institution}</div>
              <div className="text-slate-500">{item.period}</div>
            </div>
          ))}
          <h3 className="mt-4 text-[11px] font-bold tracking-[0.16em] uppercase">Expertise</h3>
          <ul className="mt-1 list-disc pl-4 text-[10px]">
            {d.skills.map((skill) => (
              <li key={skill}>{skill}</li>
            ))}
          </ul>
          {d.certifications.length ? (
            <>
              <h3 className="mt-4 text-[11px] font-bold tracking-[0.16em] uppercase">Certifications</h3>
              {d.certifications.map((item) => (
                <p key={item.name} className="mt-1 text-[10px]">
                  {item.name}
                </p>
              ))}
            </>
          ) : null}
          {references.length ? (
            <>
              <h3 className="mt-4 text-[11px] font-bold tracking-[0.16em] uppercase">References</h3>
              {references.map((block) => (
                <p key={block} className="mt-1 text-[10px]">
                  {block}
                </p>
              ))}
            </>
          ) : null}
        </div>
      </div>
      {d.website ? (
        <div className="mt-5 border-t border-slate-300 pt-2 text-center text-[9.5px] text-slate-600">
          {d.website}
          {d.email ? ` | ${d.email}` : ""}
        </div>
      ) : null}
      <span className="sr-only" style={{ color: colour }}>
        {visibleCustomSections(d).length}
      </span>
    </div>
  );
}
