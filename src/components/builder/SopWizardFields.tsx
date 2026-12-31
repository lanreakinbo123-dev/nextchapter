"use client";

import { Field, SelectField, SuggestionChips } from "@/components/builder/BuilderFields";
import {
  SOP_DESTINATION_COUNTRIES,
  SOP_FUNDING_SOURCES,
  SOP_HOME_TIES,
  SOP_RED_FLAG_TIP,
  sopRedFlagNeeded,
} from "@/lib/student-visa-sop";
import type { BuilderStepId } from "@/lib/builder-flow";

export type SopDraftFields = {
  fullName: string;
  nationality: string;
  destinationCountry: string;
  destinationCountryOther: string;
  university: string;
  courseTitle: string;
  startDateDuration: string;
  highestQualification: string;
  workExperience: string;
  studyGaps: string;
  whyCourse: string;
  whyUniCountry: string;
  whyNotHome: string;
  immediatePlan: string;
  longTermGoal: string;
  homeTies: string[];
  homeTiesNote: string;
  costs: string;
  fundingSource: string;
  financialDetails: string;
};

export function emptySopFields(): SopDraftFields {
  return {
    fullName: "",
    nationality: "",
    destinationCountry: "",
    destinationCountryOther: "",
    university: "",
    courseTitle: "",
    startDateDuration: "",
    highestQualification: "",
    workExperience: "",
    studyGaps: "",
    whyCourse: "",
    whyUniCountry: "",
    whyNotHome: "",
    immediatePlan: "",
    longTermGoal: "",
    homeTies: [],
    homeTiesNote: "",
    costs: "",
    fundingSource: "",
    financialDetails: "",
  };
}

export default function SopWizardFields({
  step,
  draft,
  update,
  suggestions,
  suggestBusy,
  onSuggest,
}: {
  step: BuilderStepId;
  draft: SopDraftFields;
  update: (patch: Partial<SopDraftFields>) => void;
  suggestions: string[];
  suggestBusy: boolean;
  onSuggest: () => void;
}) {
  const redFlag = sopRedFlagNeeded(draft.highestQualification, draft.courseTitle, draft.whyCourse);

  if (step === "sop_applicant") {
    return (
      <div className="mt-8 grid gap-3" data-sop-section="A">
        <p className="text-xs font-bold uppercase tracking-wider text-amber-400">Section A · Applicant and target course</p>
        <Field label="Full name" value={draft.fullName} onChange={(fullName) => update({ fullName })} />
        <Field label="Nationality" value={draft.nationality} onChange={(nationality) => update({ nationality })} />
        <SelectField
          label="Destination country"
          value={draft.destinationCountry}
          options={[...SOP_DESTINATION_COUNTRIES]}
          onChange={(destinationCountry) => update({ destinationCountry })}
        />
        {draft.destinationCountry === "Other" ? (
          <Field label="Other destination country" value={draft.destinationCountryOther} onChange={(destinationCountryOther) => update({ destinationCountryOther })} />
        ) : null}
        <Field label="Target university or institution" value={draft.university} onChange={(university) => update({ university })} />
        <Field label="Target course title and degree level" value={draft.courseTitle} onChange={(courseTitle) => update({ courseTitle })} />
        <Field label="Course start date and duration" value={draft.startDateDuration} onChange={(startDateDuration) => update({ startDateDuration })} />
      </div>
    );
  }

  if (step === "sop_background") {
    return (
      <div className="mt-8 grid gap-3" data-sop-section="B">
        <p className="text-xs font-bold uppercase tracking-wider text-amber-400">Section B · Academic and work background</p>
        <Field label="Highest completed qualification" value={draft.highestQualification} onChange={(highestQualification) => update({ highestQualification })} />
        <label className="block text-xs font-medium text-slate-300">Relevant work experience (optional)</label>
        <textarea rows={4} value={draft.workExperience} onChange={(event) => update({ workExperience: event.target.value })} className="w-full rounded-xl bg-black/40 border border-white/10 px-3 py-3 text-sm text-white" />
        <Field label="Study gaps (optional)" value={draft.studyGaps} onChange={(studyGaps) => update({ studyGaps })} />
      </div>
    );
  }

  if (step === "sop_course") {
    return (
      <div className="mt-8 grid gap-4 lg:grid-cols-[1fr_240px]" data-sop-section="C">
        <div className="grid gap-3">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-400">Section C · Course and country justification</p>
          <SuggestionChips items={suggestions} actionLabel="Suggest course reasons" loading={suggestBusy} error="" onAction={onSuggest} onToggle={(item) => update({ whyCourse: draft.whyCourse ? `${draft.whyCourse}\n${item}` : item })} />
          <label className="block text-xs font-medium text-slate-300">Why this specific course?</label>
          <textarea rows={4} value={draft.whyCourse} onChange={(event) => update({ whyCourse: event.target.value })} className="w-full rounded-xl bg-black/40 border border-white/10 px-3 py-3 text-sm text-white" />
          <label className="block text-xs font-medium text-slate-300">Why this university and destination country?</label>
          <textarea rows={4} value={draft.whyUniCountry} onChange={(event) => update({ whyUniCountry: event.target.value })} className="w-full rounded-xl bg-black/40 border border-white/10 px-3 py-3 text-sm text-white" />
          <label className="block text-xs font-medium text-slate-300">Why not study this in your home country?</label>
          <textarea rows={4} value={draft.whyNotHome} onChange={(event) => update({ whyNotHome: event.target.value })} className="w-full rounded-xl bg-black/40 border border-white/10 px-3 py-3 text-sm text-white" />
        </div>
        <aside className={`rounded-2xl border p-4 h-fit ${redFlag ? "border-amber-400 bg-amber-500/15" : "border-white/10 bg-white/[0.03]"}`} data-red-flag={redFlag ? "active" : "idle"}>
          <p className="text-xs font-bold uppercase tracking-wider text-amber-300">Red Flag Checker</p>
          <p className="mt-2 text-sm text-slate-200">{SOP_RED_FLAG_TIP}</p>
        </aside>
      </div>
    );
  }

  if (step === "sop_career") {
    return (
      <div className="mt-8 grid gap-3" data-sop-section="D">
        <p className="text-xs font-bold uppercase tracking-wider text-amber-400">Section D · Career goals and home ties</p>
        <label className="block text-xs font-medium text-slate-300">Immediate career plan after graduation</label>
        <textarea rows={4} value={draft.immediatePlan} onChange={(event) => update({ immediatePlan: event.target.value })} className="w-full rounded-xl bg-black/40 border border-white/10 px-3 py-3 text-sm text-white" />
        <label className="block text-xs font-medium text-slate-300">Long-term career goal, 5+ years (optional)</label>
        <textarea rows={3} value={draft.longTermGoal} onChange={(event) => update({ longTermGoal: event.target.value })} className="w-full rounded-xl bg-black/40 border border-white/10 px-3 py-3 text-sm text-white" />
        <p className="text-xs font-medium text-slate-300">Ties to home country</p>
        <div className="grid gap-2">
          {SOP_HOME_TIES.map((tie) => (
            <label key={tie} className="flex items-center gap-2 text-sm text-slate-200">
              <input
                type="checkbox"
                checked={draft.homeTies.includes(tie)}
                onChange={(event) =>
                  update({
                    homeTies: event.target.checked ? [...draft.homeTies, tie] : draft.homeTies.filter((item) => item !== tie),
                  })
                }
              />
              {tie}
            </label>
          ))}
        </div>
        <Field label="Home ties note (optional)" value={draft.homeTiesNote} onChange={(homeTiesNote) => update({ homeTiesNote })} />
      </div>
    );
  }

  if (step === "sop_finance") {
    return (
      <div className="mt-8 grid gap-3" data-sop-section="E">
        <p className="text-xs font-bold uppercase tracking-wider text-amber-400">Section E · Financial sponsorship</p>
        <Field label="Total tuition fee and living cost estimate (optional)" value={draft.costs} onChange={(costs) => update({ costs })} />
        <SelectField label="Funding source" value={draft.fundingSource} options={[...SOP_FUNDING_SOURCES]} onChange={(fundingSource) => update({ fundingSource })} />
        <label className="block text-xs font-medium text-slate-300">Financial details (optional)</label>
        <textarea rows={4} value={draft.financialDetails} onChange={(event) => update({ financialDetails: event.target.value })} className="w-full rounded-xl bg-black/40 border border-white/10 px-3 py-3 text-sm text-white" />
      </div>
    );
  }

  return null;
}
