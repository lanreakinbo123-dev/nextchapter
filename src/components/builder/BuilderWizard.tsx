"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import DocumentStudio from "@/components/DocumentStudio";
import CvPreview from "@/components/CvPreview";
import LetterPreview from "@/components/LetterPreview";
import LayoutThemeBar from "@/components/LayoutThemeBar";
import SiteLogo from "@/components/SiteLogo";
import { CV_TEMPLATES, isNewCvTemplate, type CvTemplateId } from "@/lib/cv-templates";
import { LETTER_TEMPLATES, isNewLetterTemplate, type LetterTemplateId } from "@/lib/letter-templates";
import { SAMPLE_COVER_LETTER, SAMPLE_CV, SAMPLE_CV_NEW, SAMPLE_PERSONAL_STATEMENT, SAMPLE_STATEMENT_OF_PURPOSE } from "@/lib/sample-documents";
import { readGuestDraft, writeGuestDraft } from "@/lib/guest-draft";
import {
  AutocompleteField,
  Field,
  SelectField,
  SuggestionChips,
  requestSuggestions,
} from "@/components/builder/BuilderFields";
import {
  CUSTOM_SECTION_PICKS,
  DEGREE_COURSES,
  JOB_TITLES,
  MONTHS,
  QUALIFICATIONS,
  yearOptions,
} from "@/lib/builder-options";
import {
  EXPERIENCE_CHOICES,
  experienceHeading,
  experienceLevelFromChoice,
  recommendedCvTemplates,
  stepsForDocument,
  type BuilderDocument,
  type BuilderStepId,
} from "@/lib/builder-flow";
import SopWizardFields, { emptySopFields, type SopDraftFields } from "@/components/builder/SopWizardFields";
import { missingStudentVisaSopFields } from "@/lib/student-visa-sop";

type JobEntry = {
  id: string;
  title: string;
  company: string;
  entryMonth: string;
  entryYear: string;
  exitMonth: string;
  exitYear: string;
  descriptions: string[];
  current?: boolean;
};

type CustomSection = {
  heading: string;
  content: string;
};

type EducationEntry = {
  institution: string;
  course: string;
  qualification: string;
  graduationMonth: string;
  graduationYear: string;
};

type CertEntry = {
  issuingOrg: string;
  courseName: string;
  issueMonth: string;
  issueYear: string;
};

type BuilderDraft = {
  documentType: BuilderDocument;
  mode: "paste_cv" | "fill_form";
  startMode: "create" | "upload";
  experienceChoice: string;
  experienceLevel: string;
  firstName: string;
  surname: string;
  fullName: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  targetRole: string;
  targetCompany: string;
  skills: string;
  details: string;
  careerGoals: string;
  programOrDegree: string;
  university: string;
  pastedCV: string;
  cvTemplate: CvTemplateId;
  accentColour: string;
  coverLetterTemplate: LetterTemplateId;
  personalStatementTemplate: LetterTemplateId;
  jobEntries: JobEntry[];
  educationFields: EducationEntry[];
  certificationFields: CertEntry[];
  customSections: CustomSection[];
  builderStep: BuilderStepId;
  outputTitle: string;
  outputContent: string;
  format: "pdf";
} & SopDraftFields;

const emptyJob = (): JobEntry => ({
  id: String(Date.now()),
  title: "",
  company: "",
  entryMonth: "",
  entryYear: "",
  exitMonth: "",
  exitYear: "",
  descriptions: [""],
  current: false,
});

function blankDraft(documentType: BuilderDocument): BuilderDraft {
  return {
    documentType,
    mode: "fill_form",
    startMode: "create",
    experienceChoice: "",
    experienceLevel: "entry",
    firstName: "",
    surname: "",
    email: "",
    phone: "",
    location: "",
    website: "",
    targetRole: "",
    targetCompany: "",
    skills: "",
    details: "",
    careerGoals: "",
    programOrDegree: "",
    pastedCV: "",
    cvTemplate: "clean",
    accentColour: "#1D395D",
    coverLetterTemplate: "clean",
    personalStatementTemplate: "serif",
    jobEntries: [emptyJob()],
    educationFields: [{ institution: "", course: "", qualification: "", graduationMonth: "", graduationYear: "" }],
    certificationFields: [{ issuingOrg: "", courseName: "", issueMonth: "", issueYear: "" }],
    customSections: [{ heading: "", content: "" }],
    builderStep: documentType === "cv" ? "start" : documentType === "cover_letter" ? "target" : documentType === "statement_of_purpose" ? "sop_applicant" : "programme",
    outputTitle: "",
    outputContent: "",
    format: "pdf",
    ...emptySopFields(),
  };
}

export default function BuilderWizard({ documentType }: { documentType: BuilderDocument }) {
  const [draft, setDraft] = useState<BuilderDraft>(() => blankDraft(documentType));
  const [ready, setReady] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [suggestBusy, setSuggestBusy] = useState("");
  const [suggestError, setSuggestError] = useState("");
  const [bulletSuggestions, setBulletSuggestions] = useState<Record<string, string[]>>({});
  const [skillSuggestions, setSkillSuggestions] = useState<string[]>([]);
  const [summaryOptions, setSummaryOptions] = useState<string[]>([]);
  const [coverOpenings, setCoverOpenings] = useState<string[]>([]);
  const [coverStrengths, setCoverStrengths] = useState<string[]>([]);
  const [statementMotivation, setStatementMotivation] = useState<string[]>([]);
  const [statementGoals, setStatementGoals] = useState<string[]>([]);
  const [statementExperience, setStatementExperience] = useState<string[]>([]);
  const years = useMemo(() => yearOptions(), []);

  const steps = useMemo(() => stepsForDocument(documentType, draft.startMode), [documentType, draft.startMode]);
  const stepIndex = Math.max(0, steps.indexOf(draft.builderStep));
  const step = steps[stepIndex] || steps[0];

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const saved = readGuestDraft<Partial<BuilderDraft>>();
      const params = new URLSearchParams(window.location.search);
      const requested = params.get("step") as BuilderStepId | null;
      setDraft((current) => {
        const next = saved && saved.documentType === documentType ? { ...blankDraft(documentType), ...saved, documentType } : current;
        if (requested === "upload") {
          next.startMode = "upload";
          next.mode = "paste_cv";
        }
        if (requested && stepsForDocument(documentType, next.startMode).includes(requested)) {
          next.builderStep = requested;
        }
        return next;
      });
      setReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [documentType]);

  useEffect(() => {
    if (!ready) return;
    const fullName = `${draft.firstName} ${draft.surname}`.trim() || draft.fullName;
    const targetRole = draft.targetRole || draft.jobEntries[0]?.title || draft.programOrDegree || "Professional";
    writeGuestDraft({
      ...draft,
      fullName: draft.fullName || fullName,
      targetRole: draft.courseTitle || targetRole,
      programOrDegree: draft.courseTitle || draft.programOrDegree,
      university: draft.university,
    });
    const url = new URL(window.location.href);
    url.searchParams.set("step", draft.builderStep);
    window.history.replaceState({}, "", `${url.pathname}?${url.searchParams.toString()}`);
  }, [draft, ready]);

  const update = (patch: Partial<BuilderDraft>) => setDraft((current) => ({ ...current, ...patch }));

  const go = (direction: 1 | -1) => {
    const nextIndex = stepIndex + direction;
    if (nextIndex < 0) {
      window.location.href = "/builder";
      return;
    }
    if (nextIndex >= steps.length) return;
    if (direction === 1 && documentType === "statement_of_purpose" && step !== "template") {
      const missing = missingStudentVisaSopFields({
        ...draft,
        fullName: draft.fullName || `${draft.firstName} ${draft.surname}`.trim(),
      });
      const stepRequired: Record<string, string[]> = {
        sop_applicant: ["full name", "nationality", "destination country", "university", "course", "start date and duration"],
        sop_background: ["highest qualification"],
        sop_course: ["why this course", "why this university and country", "why not study at home"],
        sop_career: ["immediate career plan"],
        sop_finance: ["funding source"],
      };
      const blocked = missing.filter((item) => (stepRequired[step] || []).includes(item));
      if (blocked.length) {
        setSuggestError(`Please complete: ${blocked.join(", ")}.`);
        return;
      }
    }
    setSuggestError("");
    update({ builderStep: steps[nextIndex] });
  };

  const uploadCv = async (file: File) => {
    setUploadStatus("Reading your CV...");
    try {
      const form = new FormData();
      form.set("file", file);
      const res = await fetch("/api/parse-cv", { method: "POST", body: form, credentials: "include" });
      const data = await res.json();
      if (!res.ok || !data.text) throw new Error(data.error || "Could not read that file.");
      update({ pastedCV: String(data.text).slice(0, 12000), mode: "paste_cv", startMode: "upload" });
      setUploadStatus("CV uploaded. We will reformat it and fill in your details.");
    } catch (err) {
      setUploadStatus(err instanceof Error ? err.message : "Could not read that file.");
    }
  };

  if (!ready) {
    return (
      <main className="min-h-screen bg-[#070b18] text-slate-100">
        <LayoutThemeBar />
        <header className="fixed top-[52px] left-0 right-0 z-40 border-b border-white/10 bg-[#070b18]/90 backdrop-blur-md">
          <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between">
            <span className="text-sm text-slate-300">Back</span>
            <Link href="/" className="text-xs font-bold text-amber-300">
              Home
            </Link>
          </div>
        </header>
      </main>
    );
  }

  if (step === "finalise") {
    return (
      <main className="min-h-screen bg-[#070b18] text-slate-100">
        <LayoutThemeBar />
        <div className="pt-20 px-4">
          <div className="flex items-center gap-4">
            <button type="button" onClick={() => go(-1)} className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white">
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
            <button
              type="button"
              className="text-xs font-bold text-amber-300 hover:text-amber-200"
              onClick={() => {
                writeGuestDraft({ ...draft, fullName: `${draft.firstName} ${draft.surname}`.trim() || draft.fullName });
                if (window.confirm("Your draft is saved. Go to the homepage?")) window.location.href = "/";
              }}
            >
              Home
            </button>
          </div>
          <p className="mt-3 text-xs font-bold uppercase tracking-wider text-amber-400">
            Step {steps.length} of {steps.length}
          </p>
        </div>
        <DocumentStudio surface="finalise" forcedDocumentType={documentType} />
      </main>
    );
  }

  const title =
    step === "start"
      ? "How do you want to start?"
      : step === "upload"
        ? "Upload or paste your CV"
        : step === "experience"
          ? "How long have you been working?"
          : step === "template"
            ? "Pick a template"
            : step === "contact"
              ? "Heading and contact details"
              : step === "work"
                ? "Work history"
                : step === "education"
                  ? "Education"
                  : step === "skills"
                    ? "Skills"
                    : step === "summary"
                      ? documentType === "cv"
                        ? "Summary"
                        : "Your background"
                      : step === "extras"
                        ? "Certifications"
                        : step === "custom"
                          ? "Custom sections"
                        : step === "target"
                          ? "Which job is this letter for?"
                          : step === "programme"
                            ? "Which programme are you applying for?"
                            : step === "sop_applicant"
                              ? "Applicant and target course"
                              : step === "sop_background"
                                ? "Academic and work background"
                                : step === "sop_course"
                                  ? "Course and country justification"
                                  : step === "sop_career"
                                    ? "Career goals and home ties"
                                    : step === "sop_finance"
                                      ? "Financial sponsorship"
                                      : "Motivation and goals";

  return (
    <main className="min-h-screen bg-[#070b18] text-slate-100 flex flex-col">
      <LayoutThemeBar />
      <header className="fixed top-[52px] left-0 right-0 z-40 border-b border-white/10 bg-[#070b18]/90 backdrop-blur-md">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between">
          <button type="button" onClick={() => go(-1)} className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white" aria-label="Back">
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <div className="flex items-center gap-3">
            <Link href="/" className="inline-flex items-center" aria-label="Home">
              <SiteLogo />
            </Link>
            <button
              type="button"
              className="text-xs font-bold text-amber-300 hover:text-amber-200"
              onClick={() => {
                writeGuestDraft({ ...draft, fullName: `${draft.firstName} ${draft.surname}`.trim() || draft.fullName });
                if (window.confirm("Your draft is saved. Go to the homepage?")) window.location.href = "/";
              }}
            >
              Home
            </button>
          </div>
          <span className="text-xs font-bold text-amber-300">
            Step {stepIndex + 1} of {steps.length}
          </span>
        </div>
        <div className="h-1 bg-white/10">
          <div className="h-1 bg-amber-500" style={{ width: `${((stepIndex + 1) / steps.length) * 100}%` }} />
        </div>
      </header>

      <section className="flex-1 pt-36 pb-28 px-4">
        <div className="max-w-3xl mx-auto">
          {step === "template" ? (
            <div>
              {documentType === "cv" ? (
                <p className="text-sm font-bold uppercase tracking-wider text-amber-400">
                  {experienceHeading(draft.experienceChoice, draft.experienceLevel)}
                </p>
              ) : null}
              <h2 className="mt-2 text-3xl sm:text-4xl font-black text-white">
                {documentType === "cv" ? "Pick a CV template" : "Pick a template"}
              </h2>
            </div>
          ) : (
            <h2 className="text-3xl sm:text-4xl font-black text-white">{title}</h2>
          )}

          {step === "start" && (
            <div className="mt-8 grid gap-3">
              <ChoiceCard
                title="Create a new CV"
                hint="Step by step, one question at a time."
                onClick={() => update({ startMode: "create", mode: "fill_form", builderStep: "experience" })}
              />
              <ChoiceCard
                title="Upload an existing CV"
                hint="We'll reformat it and fill in your details."
                onClick={() => update({ startMode: "upload", mode: "paste_cv", builderStep: "upload" })}
              />
            </div>
          )}

          {step === "upload" && (
            <div className="mt-8 space-y-4">
              <label className="block rounded-2xl border border-dashed border-amber-500/40 bg-amber-950/20 p-6 cursor-pointer">
                <span className="font-bold text-white">Choose a PDF or Word CV</span>
                <input
                  type="file"
                  accept=".pdf,.docx,.doc"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void uploadCv(file);
                  }}
                />
              </label>
              <textarea
                rows={8}
                value={draft.pastedCV}
                onChange={(event) => update({ pastedCV: event.target.value, mode: "paste_cv" })}
                placeholder="Or paste your CV text here"
                className="w-full rounded-2xl bg-black/40 border border-white/10 px-4 py-3 text-sm text-white"
              />
              {uploadStatus && <p className="text-sm text-amber-300">{uploadStatus}</p>}
            </div>
          )}

          {step === "experience" && (
            <div className="mt-8 grid gap-3">
              {EXPERIENCE_CHOICES.map((choice) => (
                <ChoiceCard
                  key={choice.id}
                  title={choice.label}
                  hint={choice.hint}
                  selected={draft.experienceChoice === choice.id}
                  onClick={() =>
                    update({
                      experienceChoice: choice.id,
                      experienceLevel: experienceLevelFromChoice(choice.id),
                      builderStep: "template",
                    })
                  }
                />
              ))}
            </div>
          )}

          {step === "template" && (
            <div className="mt-8 pb-28">
              <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {(documentType === "cv" ? CV_TEMPLATES : LETTER_TEMPLATES)
                  .slice()
                  .sort((a, b) => {
                    if (documentType !== "cv") return 0;
                    const recommended = recommendedCvTemplates(draft.experienceLevel);
                    return Number(recommended.includes(b.id)) - Number(recommended.includes(a.id));
                  })
                  .map((template) => {
                    const selected =
                      documentType === "cv"
                        ? draft.cvTemplate === template.id
                        : documentType === "cover_letter"
                          ? draft.coverLetterTemplate === template.id
                          : draft.personalStatementTemplate === template.id;
                    return (
                      <button
                        key={template.id}
                        type="button"
                        onClick={() => {
                          if (documentType === "cv") update({ cvTemplate: template.id as CvTemplateId });
                          else if (documentType === "cover_letter") update({ coverLetterTemplate: template.id as LetterTemplateId });
                          else update({ personalStatementTemplate: template.id as LetterTemplateId });
                          setPreviewOpen(true);
                        }}
                        className={`text-left rounded-2xl border overflow-hidden ${selected ? "border-amber-400 ring-2 ring-amber-400/70" : "border-white/10"}`}
                      >
                        <TemplateThumb>
                          {documentType === "cv" ? (
                            <CvPreview
                              data={isNewCvTemplate(template.id) ? SAMPLE_CV_NEW : SAMPLE_CV}
                              template={template.id as CvTemplateId}
                              accent={draft.accentColour}
                            />
                          ) : (
                            <LetterPreview
                              data={
                                documentType === "cover_letter"
                                  ? SAMPLE_COVER_LETTER
                                  : documentType === "statement_of_purpose"
                                    ? SAMPLE_STATEMENT_OF_PURPOSE
                                    : SAMPLE_PERSONAL_STATEMENT
                              }
                              template={template.id as LetterTemplateId}
                              accent={draft.accentColour}
                            />
                          )}
                        </TemplateThumb>
                        <div className="px-3 py-2 bg-[#0b1220]">
                          <span className="text-xs sm:text-sm font-bold text-white">{template.name}</span>
                          {(documentType === "cv" ? isNewCvTemplate(template.id) : isNewLetterTemplate(template.id)) ? (
                            <p className="mt-1 text-[11px] text-amber-300">New</p>
                          ) : null}
                          {documentType === "cv" && recommendedCvTemplates(draft.experienceLevel).includes(template.id) ? (
                            <p className="mt-1 text-[11px] text-amber-300">Recommended</p>
                          ) : null}
                        </div>
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          {step === "contact" && (
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="First name" value={draft.firstName} onChange={(firstName) => update({ firstName })} />
              <Field label="Surname" value={draft.surname} onChange={(surname) => update({ surname })} />
              <Field label="City / town" value={draft.location} onChange={(location) => update({ location })} />
              <Field label="Phone" value={draft.phone} onChange={(phone) => update({ phone })} />
              <Field label="Email" value={draft.email} onChange={(email) => update({ email })} />
              <Field label="LinkedIn or website (optional)" value={draft.website} onChange={(website) => update({ website })} />
            </div>
          )}

          {step === "work" && (
            <div className="mt-8 space-y-4">
              {draft.jobEntries.map((job, index) => (
                <div key={job.id} className="rounded-2xl border border-white/10 p-4 space-y-3">
                  <AutocompleteField label="Job title" value={job.title} options={JOB_TITLES} onChange={(title) => updateJob(index, { title })} />
                  <Field label="Employer" value={job.company} onChange={(company) => updateJob(index, { company })} />
                  <div className="grid grid-cols-2 gap-3">
                    <SelectField label="Start month" value={job.entryMonth} options={MONTHS} onChange={(entryMonth) => updateJob(index, { entryMonth })} />
                    <SelectField label="Start year" value={job.entryYear} options={years} onChange={(entryYear) => updateJob(index, { entryYear })} />
                    <SelectField label="End month" value={job.current ? "" : job.exitMonth} options={MONTHS} disabled={Boolean(job.current)} onChange={(exitMonth) => updateJob(index, { exitMonth })} />
                    <SelectField label="End year" value={job.current ? "" : job.exitYear} options={years} disabled={Boolean(job.current)} onChange={(exitYear) => updateJob(index, { exitYear })} />
                  </div>
                  <label className="flex items-center gap-3 text-sm text-slate-200">
                    <input
                      type="checkbox"
                      checked={Boolean(job.current)}
                      onChange={(event) => updateJob(index, { current: event.target.checked, exitMonth: event.target.checked ? "" : job.exitMonth, exitYear: event.target.checked ? "" : job.exitYear })}
                      className="h-5 w-5"
                    />
                    Currently work here
                  </label>
                  <label className="block text-xs font-medium text-slate-300">What did you do?</label>
                  <SuggestionChips
                    items={bulletSuggestions[job.id] || []}
                    actionLabel="Suggest bullet points"
                    loading={suggestBusy === `bullets-${job.id}`}
                    error={suggestBusy === `bullets-${job.id}` ? "" : suggestError}
                    onAction={() => void loadBullets(job)}
                    onToggle={(item) => {
                      const current = job.descriptions.filter(Boolean);
                      if (!current.includes(item)) updateJob(index, { descriptions: [...current, item] });
                    }}
                  />
                  <textarea
                    rows={4}
                    value={job.descriptions.join("\n")}
                    onChange={(event) => updateJob(index, { descriptions: event.target.value.split("\n") })}
                    className="w-full rounded-xl bg-black/40 border border-white/10 px-3 py-3 text-sm text-white"
                  />
                </div>
              ))}
              <button
                type="button"
                onClick={() => update({ jobEntries: [...draft.jobEntries, emptyJob()] })}
                className="text-sm font-bold text-amber-400 py-3"
              >
                Add another role
              </button>
            </div>
          )}

          {step === "education" && (
            <div className="mt-8 space-y-4">
              {draft.educationFields.map((item, index) => (
                <div key={index} className="rounded-2xl border border-white/10 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="Institution" value={item.institution} onChange={(institution) => updateEducation(index, { institution })} />
                  <AutocompleteField label="Course" value={item.course} options={DEGREE_COURSES} fromFirstLetter onChange={(course) => updateEducation(index, { course })} />
                  <SelectField label="Qualification" value={item.qualification} options={QUALIFICATIONS} onChange={(qualification) => updateEducation(index, { qualification })} />
                  <SelectField label="Graduation year" value={item.graduationYear} options={years} onChange={(graduationYear) => updateEducation(index, { graduationYear })} />
                </div>
              ))}
              <button
                type="button"
                onClick={() => update({ educationFields: [...draft.educationFields, { institution: "", course: "", qualification: "", graduationMonth: "", graduationYear: "" }] })}
                className="text-sm font-bold text-amber-400 py-3"
              >
                Add another education entry
              </button>
            </div>
          )}

          {step === "skills" && (
            <div className="mt-8 space-y-4">
              <SuggestionChips
                items={skillSuggestions}
                selected={draft.skills.split(",").map((item) => item.trim()).filter(Boolean)}
                actionLabel="Suggest skills"
                loading={suggestBusy === "skills"}
                error={suggestError}
                onAction={() => void loadSkills()}
                onToggle={(item) => {
                  const current = draft.skills.split(",").map((skill) => skill.trim()).filter(Boolean);
                  const next = current.includes(item) ? current.filter((skill) => skill !== item) : [...current, item];
                  update({ skills: next.join(", ") });
                }}
              />
              <Field label="Skills, separated by commas" value={draft.skills} onChange={(skills) => update({ skills })} />
            </div>
          )}

          {step === "summary" && (
            <div className="mt-8 space-y-4">
              {documentType === "cv" ? (
                <>
                  <div className="flex flex-wrap gap-3">
                    <button type="button" onClick={() => void loadSummaries(false)} disabled={suggestBusy === "summary"} className="px-4 py-3 rounded-xl font-bold text-sm text-white bg-amber-600 hover:bg-amber-500 disabled:opacity-60">
                      {suggestBusy === "summary" ? "Writing summaries..." : "Suggest summaries"}
                    </button>
                    <button type="button" onClick={() => void loadSummaries(true)} disabled={suggestBusy === "summary"} className="px-4 py-3 rounded-xl font-bold text-sm text-white border border-white/20">
                      Regenerate
                    </button>
                  </div>
                  {suggestError ? <p className="text-sm text-amber-300">{suggestError}</p> : null}
                  <div className="grid gap-3">
                    {summaryOptions.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => update({ details: item })}
                        className={`text-left rounded-2xl border p-4 text-sm ${draft.details === item ? "border-amber-400 bg-amber-500/10 text-white" : "border-white/10 text-slate-100"}`}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </>
              ) : documentType === "cover_letter" ? (
                <>
                  <SuggestionChips items={coverOpenings} actionLabel="Suggest opening lines" loading={suggestBusy === "cover"} error={suggestError} onAction={() => void loadCoverPoints()} onToggle={(item) => update({ details: draft.details ? `${draft.details}\n${item}` : item })} />
                  <SuggestionChips items={coverStrengths} actionLabel="Suggest key strengths" loading={suggestBusy === "cover"} error="" onAction={() => void loadCoverPoints()} onToggle={(item) => update({ details: draft.details ? `${draft.details}\n${item}` : item })} />
                </>
              ) : (
                <>
                  <SuggestionChips items={statementGoals} actionLabel="Suggest goals" loading={suggestBusy === "statement"} error={suggestError} onAction={() => void loadStatementPoints()} onToggle={(item) => update({ details: draft.details ? `${draft.details}\n${item}` : item })} />
                  <SuggestionChips items={statementExperience} actionLabel="Suggest relevant experience" loading={suggestBusy === "statement"} error="" onAction={() => void loadStatementPoints()} onToggle={(item) => update({ details: draft.details ? `${draft.details}\n${item}` : item })} />
                </>
              )}
              <textarea
                rows={6}
                value={draft.details}
                onChange={(event) => update({ details: event.target.value })}
                placeholder="A short profile using only experience you actually have"
                className="w-full rounded-2xl bg-black/40 border border-white/10 px-4 py-3 text-sm text-white"
              />
            </div>
          )}

          {step === "extras" && (
            <div className="mt-8 space-y-4">
              {draft.certificationFields.map((item, index) => (
                <div key={index} className="rounded-2xl border border-white/10 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="Issuing organisation" value={item.issuingOrg} onChange={(issuingOrg) => updateCert(index, { issuingOrg })} />
                  <Field label="Certificate title" value={item.courseName} onChange={(courseName) => updateCert(index, { courseName })} />
                  <SelectField label="Month issued" value={item.issueMonth} options={MONTHS} onChange={(issueMonth) => updateCert(index, { issueMonth })} />
                  <SelectField label="Year issued" value={item.issueYear} options={years} onChange={(issueYear) => updateCert(index, { issueYear })} />
                </div>
              ))}
              <button
                type="button"
                onClick={() => update({ certificationFields: [...draft.certificationFields, { issuingOrg: "", courseName: "", issueMonth: "", issueYear: "" }] })}
                className="text-sm font-bold text-amber-400 py-3"
              >
                Add another certification
              </button>
              <Field label="Target role (optional)" value={draft.targetRole} onChange={(targetRole) => update({ targetRole })} />
            </div>
          )}

          {step === "custom" && (
            <div className="mt-8 space-y-4">
              {draft.customSections.map((section, index) => (
                <div key={index} className="rounded-2xl border border-white/10 p-4 space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {CUSTOM_SECTION_PICKS.map((pick) => (
                      <button
                        key={pick}
                        type="button"
                        onClick={() => updateCustom(index, { heading: pick })}
                        className={`px-3 py-2 rounded-xl text-sm border ${section.heading === pick ? "border-amber-400 text-white" : "border-white/10 text-slate-200"}`}
                      >
                        {pick}
                      </button>
                    ))}
                  </div>
                  <Field label="Subheading" value={section.heading} onChange={(heading) => updateCustom(index, { heading })} />
                  <label className="block text-xs font-medium text-slate-300">Content</label>
                  <textarea
                    rows={4}
                    value={section.content}
                    onChange={(event) => updateCustom(index, { content: event.target.value })}
                    className="w-full rounded-xl bg-black/40 border border-white/10 px-3 py-3 text-sm text-white"
                  />
                </div>
              ))}
              <button
                type="button"
                onClick={() => update({ customSections: [...draft.customSections, { heading: "", content: "" }] })}
                className="text-sm font-bold text-amber-400 py-3"
              >
                Add another section
              </button>
            </div>
          )}

          {step === "target" && (
            <div className="mt-8 grid gap-3">
              <Field label="Target job" value={draft.targetRole} onChange={(targetRole) => update({ targetRole })} />
              <Field label="Company" value={draft.targetCompany} onChange={(targetCompany) => update({ targetCompany })} />
            </div>
          )}

          {step === "programme" && (
            <div className="mt-8 grid gap-3">
              <Field label="Programme or degree" value={draft.programOrDegree} onChange={(programOrDegree) => update({ programOrDegree, targetRole: programOrDegree })} />
              <Field label="University" value={draft.university} onChange={(university) => update({ university, targetCompany: university })} />
            </div>
          )}

          {suggestError && step.startsWith("sop_") ? <p className="mt-4 text-sm text-amber-300">{suggestError}</p> : null}
          {step.startsWith("sop_") ? (
            <SopWizardFields
              step={step}
              draft={draft}
              update={update}
              suggestions={statementMotivation}
              suggestBusy={suggestBusy === "statement"}
              onSuggest={() => void loadStatementPoints()}
            />
          ) : null}

          {step === "motivation" && (
            <div className="mt-8 space-y-4">
              <SuggestionChips
                items={statementMotivation}
                actionLabel="Suggest motivation points"
                loading={suggestBusy === "statement"}
                error={suggestError}
                onAction={() => void loadStatementPoints()}
                onToggle={(item) => update({ careerGoals: draft.careerGoals ? `${draft.careerGoals}\n${item}` : item })}
              />
              <textarea
                rows={6}
                value={draft.careerGoals}
                onChange={(event) => update({ careerGoals: event.target.value })}
                placeholder="Why this programme, and what you hope to do afterwards"
                className="w-full rounded-2xl bg-black/40 border border-white/10 px-4 py-3 text-sm text-white"
              />
            </div>
          )}
        </div>
      </section>

      {previewOpen && step === "template" ? (
        <div className="fixed inset-0 z-[80] bg-black/80 backdrop-blur-md p-4 pt-24 overflow-y-auto">
          <div className="max-w-3xl mx-auto bg-white rounded-2xl relative">
            <button type="button" onClick={() => setPreviewOpen(false)} className="absolute top-3 right-3 z-10 px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-900 text-white">
              Close
            </button>
            {documentType === "cv" ? (
              <CvPreview data={isNewCvTemplate(draft.cvTemplate) ? SAMPLE_CV_NEW : SAMPLE_CV} template={draft.cvTemplate} accent={draft.accentColour} />
            ) : (
              <LetterPreview
                data={
                  documentType === "cover_letter"
                    ? SAMPLE_COVER_LETTER
                    : documentType === "statement_of_purpose"
                      ? SAMPLE_STATEMENT_OF_PURPOSE
                      : SAMPLE_PERSONAL_STATEMENT
                }
                template={documentType === "cover_letter" ? draft.coverLetterTemplate : draft.personalStatementTemplate}
                accent={draft.accentColour}
              />
            )}
          </div>
        </div>
      ) : null}

      {step === "template" ? (
        <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-white/10 bg-[#070b18]/95 p-4">
          <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex items-center gap-2">
              {["#1D395D", "#C8A35E", "#059669", "#334155"].map((colour) => (
                <button
                  key={colour}
                  type="button"
                  aria-label={`Use colour ${colour}`}
                  onClick={() => update({ accentColour: colour })}
                  className={`w-8 h-8 rounded-full border-2 ${draft.accentColour === colour ? "border-white" : "border-white/20"}`}
                  style={{ background: colour }}
                />
              ))}
            </div>
            <div className="flex gap-3 sm:ml-auto w-full sm:w-auto">
              <button type="button" onClick={() => go(1)} className="flex-1 sm:flex-none px-5 py-3 rounded-xl font-bold text-white border border-white/20">
                Choose later
              </button>
              <button type="button" onClick={() => go(1)} className="flex-1 sm:flex-none px-5 py-3 rounded-xl font-bold text-white bg-amber-600 hover:bg-amber-500">
                Continue
              </button>
            </div>
          </div>
        </div>
      ) : step !== "start" && step !== "experience" ? (
        <div className="fixed bottom-0 left-0 right-0 border-t border-white/10 bg-[#070b18]/95 p-4">
          <div className="max-w-3xl mx-auto">
            <button
              type="button"
              onClick={() => go(1)}
              className="w-full py-3.5 rounded-xl font-bold text-white bg-amber-600 hover:bg-amber-500"
            >
              Continue
            </button>
          </div>
        </div>
      ) : null}
    </main>
  );

  function updateJob(index: number, patch: Partial<JobEntry>) {
    update({
      jobEntries: draft.jobEntries.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)),
    });
  }

  function updateEducation(index: number, patch: Partial<EducationEntry>) {
    update({
      educationFields: draft.educationFields.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)),
    });
  }

  function updateCert(index: number, patch: Partial<CertEntry>) {
    update({
      certificationFields: draft.certificationFields.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)),
    });
  }

  function updateCustom(index: number, patch: Partial<CustomSection>) {
    update({
      customSections: draft.customSections.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)),
    });
  }

  function workHistoryText() {
    return draft.jobEntries
      .map((job) => `${job.title} ${job.company} ${job.descriptions.filter(Boolean).join(" ")}`.trim())
      .filter(Boolean)
      .join("\n");
  }

  async function loadBullets(job: JobEntry) {
    setSuggestBusy(`bullets-${job.id}`);
    setSuggestError("");
    try {
      const data = await requestSuggestions({
        type: "bullets",
        jobTitle: job.title,
        employer: job.company,
        experienceLevel: draft.experienceLevel,
      });
      setBulletSuggestions((current) => ({ ...current, [job.id]: data.items || [] }));
    } catch (err) {
      setSuggestError(err instanceof Error ? err.message : "Could not load suggestions.");
    } finally {
      setSuggestBusy("");
    }
  }

  async function loadSkills() {
    setSuggestBusy("skills");
    setSuggestError("");
    try {
      const data = await requestSuggestions({
        type: "skills",
        jobTitle: draft.jobEntries[0]?.title || draft.targetRole,
        workHistory: workHistoryText(),
        experienceLevel: draft.experienceLevel,
      });
      setSkillSuggestions(data.items || []);
    } catch (err) {
      setSuggestError(err instanceof Error ? err.message : "Could not load suggestions.");
    } finally {
      setSuggestBusy("");
    }
  }

  async function loadSummaries(fresh: boolean) {
    setSuggestBusy("summary");
    setSuggestError("");
    try {
      const data = await requestSuggestions({
        type: "summary",
        jobTitle: draft.jobEntries[0]?.title || draft.targetRole,
        workHistory: workHistoryText(),
        experienceLevel: draft.experienceLevel,
        fresh,
      });
      setSummaryOptions(data.items || []);
    } catch (err) {
      setSuggestError(err instanceof Error ? err.message : "Could not load suggestions.");
    } finally {
      setSuggestBusy("");
    }
  }

  async function loadCoverPoints() {
    setSuggestBusy("cover");
    setSuggestError("");
    try {
      const data = await requestSuggestions({
        type: "cover_points",
        targetRole: draft.targetRole,
        targetCompany: draft.targetCompany,
        background: draft.details,
      });
      setCoverOpenings(data.openings || []);
      setCoverStrengths(data.strengths || []);
    } catch (err) {
      setSuggestError(err instanceof Error ? err.message : "Could not load suggestions.");
    } finally {
      setSuggestBusy("");
    }
  }

  async function loadStatementPoints() {
    setSuggestBusy("statement");
    setSuggestError("");
    try {
      const data = await requestSuggestions({
        type: "statement_points",
        programme: draft.courseTitle || draft.programOrDegree,
        university: draft.university,
        background: `${draft.whyCourse}\n${draft.highestQualification}\n${draft.details}\n${draft.careerGoals}`.trim(),
      });
      setStatementMotivation(data.motivation || []);
      setStatementGoals(data.goals || []);
      setStatementExperience(data.experience || []);
    } catch (err) {
      setSuggestError(err instanceof Error ? err.message : "Could not load suggestions.");
    } finally {
      setSuggestBusy("");
    }
  }
}

function TemplateThumb({ children }: { children: React.ReactNode }) {
  const frameRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.22);

  useEffect(() => {
    const frame = frameRef.current;
    const page = pageRef.current;
    if (!frame || !page) return;
    const update = () => {
      const width = page.scrollWidth || 794;
      const height = page.scrollHeight || 1123;
      setScale(Math.min(frame.clientWidth / width, frame.clientHeight / height));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(frame);
    observer.observe(page);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={frameRef} className="relative w-full aspect-[210/297] overflow-hidden bg-white">
      <div
        ref={pageRef}
        className="absolute top-0 left-1/2 origin-top"
        style={{ width: 794, transform: `translateX(-50%) scale(${scale})` }}
      >
        {children}
      </div>
    </div>
  );
}

function ChoiceCard({
  title,
  hint,
  selected,
  onClick,
}: {
  title: string;
  hint: string;
  selected?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full text-left rounded-2xl border p-5 ${selected ? "border-amber-400 bg-amber-500/10" : "border-white/10 bg-white/[0.03] hover:border-amber-500/40"}`}
    >
      <div className="text-lg font-bold text-white">{title}</div>
      <p className="mt-1 text-sm text-slate-300">{hint}</p>
    </button>
  );
}

