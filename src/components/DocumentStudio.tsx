"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import confetti from "canvas-confetti";
import {
  Sparkles,
  Download,
  FileText,
  FileSpreadsheet,
  CheckCircle,
  Copy,
  RefreshCw,
  Check,
  Eye,
  Edit3,
  GraduationCap,
  Briefcase,
  FileCheck,
  Zap,
  Plus,
  Trash2,
  Lightbulb,
  ArrowDownUp,
  ListPlus,
  ClipboardCheck,
  ClipboardList,
  ChevronRight,
  Wand2,
  Upload,
  FileUp,
  XCircle,
  Lock,
  Unlock,
  ExternalLink,
  BadgeCheck,
} from "lucide-react";
import CvPreview from "@/components/CvPreview";
import LetterPreview from "@/components/LetterPreview";
import TemplateGallery from "@/components/TemplateGallery";
import { CV_TEMPLATES, CvData, CvTemplateId } from "@/lib/cv-templates";
import { LETTER_TEMPLATES, LetterData, LetterTemplateId } from "@/lib/letter-templates";
import { clearGuestDraft, readGuestDraft, writeGuestDraft } from "@/lib/guest-draft";
import { clearAuthResume, readAuthResume, rememberAuthResume } from "@/components/AuthPanel";

type DocType = "cv" | "cover_letter" | "personal_statement" | "statement_of_purpose";

function googleAuthErrorMessage(code: string | null): string {
  if (code === "google_unavailable") {
    return "Gmail sign-in is not available right now. Log in with your email and password, or use a one-time email code.";
  }
  if (code === "google_denied") {
    return "Gmail sign-in was cancelled. You can still log in with your email.";
  }
  if (code === "google_unverified") {
    return "Google did not confirm that email address. Log in with your email and password, or use a one-time email code.";
  }
  if (code === "google_state" || code === "google_failed") {
    return "Could not sign in with Gmail. Log in with your email and password, or use a one-time email code.";
  }
  return "";
}

const googleAuthErrorListeners = new Set<() => void>();

function subscribeToGoogleAuthError(listener: () => void) {
  googleAuthErrorListeners.add(listener);
  return () => {
    googleAuthErrorListeners.delete(listener);
  };
}

function getGoogleAuthErrorSnapshot() {
  return googleAuthErrorMessage(new URLSearchParams(window.location.search).get("auth_error"));
}

function getGoogleAuthErrorServerSnapshot() {
  return "";
}

function clearGoogleAuthErrorFromUrl() {
  const params = new URLSearchParams(window.location.search);
  if (!params.has("auth_error")) return;
  params.delete("auth_error");
  const next = `${window.location.pathname}${params.toString() ? `?${params}` : ""}${window.location.hash || "#studio"}`;
  window.history.replaceState({}, "", next);
  googleAuthErrorListeners.forEach((listener) => listener());
}
type ThemeMode = "amber" | "classic" | "minimal";
type DownloadKind = "pdf" | "docx";

const PENDING_CHECKOUT_KEY = "nextchapter_pending_checkout";

type StudioSnapshot = {
  format: DownloadKind;
  documentType: DocType;
  mode: "paste_cv" | "fill_form";
  fullName: string;
  email: string;
  phone: string;
  location: string;
  targetRole: string;
  targetCompany: string;
  experienceLevel: string;
  skills: string;
  details: string;
  pastedCV: string;
  outputTitle: string;
  outputContent: string;
  atsScore: number;
  keywords: string[];
  cvTemplate: CvTemplateId;
  coverLetterTemplate: LetterTemplateId;
  personalStatementTemplate: LetterTemplateId;
  programOrDegree: string;
  university: string;
  careerGoals?: string;
  website?: string;
  builderStep?: string;
  jobEntries: Array<{
    id: string;
    title: string;
    company: string;
    entryMonth: string;
    entryYear: string;
    exitMonth: string;
    exitYear: string;
    descriptions: string[];
    current?: boolean;
  }>;
  customSections?: Array<{ heading: string; content: string }>;
  educationFields: Array<{
    institution: string;
    course: string;
    qualification: string;
    graduationMonth: string;
    graduationYear: string;
  }>;
  certificationFields: Array<{
    issuingOrg: string;
    courseName: string;
    issueMonth: string;
    issueYear: string;
  }>;
  exportPayload: Record<string, unknown>;
};

// Career-level choices, in the same spirit as Zety's experience question.
const CAREER_LEVELS = [
  { id: "student", label: "No experience", hint: "Student, first job, or just starting" },
  { id: "entry", label: "Entry level", hint: "Early career, about 0–2 years" },
  { id: "mid", label: "Mid-level", hint: "About 3–5 years of work" },
  { id: "senior", label: "Senior level", hint: "Experienced specialist or lead" },
] as const;

const CAREER_LEVEL_LABELS: Record<string, string> = {
  student: "No experience",
  entry: "Entry level",
  graduate_trainee: "Entry level",
  mid: "Mid-level",
  career_change: "Mid-level",
  senior: "Senior level",
};

function normalizeExperienceLevel(value: string): string {
  if (value === "graduate_trainee") return "entry";
  if (value === "career_change") return "mid";
  if (value === "student" || value === "entry" || value === "mid" || value === "senior") return value;
  return "entry";
}

// Job description suggestions for different roles
const JOB_DESC_SUGGESTIONS: Record<string, string[]> = {
  "Graduate Trainee / Banking Analyst": [
    "Processed and reconciled daily transaction batches exceeding ₦50M across 3 branch offices, reducing reconciliation errors by 42%.",
    "Supported internal audit reviews by preparing financial documentation and variance reports for quarterly board presentations.",
    "Collaborated with senior analysts to model credit risk profiles for 200+ small business loan applications, improving approval accuracy.",
  ],
  "Software Engineer / Developer": [
    "Built and maintained RESTful APIs serving 25,000+ concurrent users with sub-200ms response times using Node.js / TypeScript.",
    "Refactored legacy database schemas resulting in 30% faster query execution and reduced server costs by 15%.",
    "Led sprint deliverables for mobile app releases, coordinating QA, design, and backend releases with 100% on-time delivery across 6 months.",
  ],
  "Product / UX Designer": [
    "Redesigned user onboarding flow for a fintech app, increasing activation rates from 34% to 68% within 2 months.",
    "Conducted 45+ user interviews across Lagos and Abuja, translating qualitative insights into 3 major feature releases.",
    "Created design system with 120+ reusable components, reducing design-to-dev handoff time by 40%.",
  ],
  "Data Analyst / BI Specialist": [
    "Built automated PowerBI dashboards tracking sales performance across 15 regions, reducing manual reporting time by 80%.",
    "Performed predictive modeling on customer retention, identifying key churn drivers and increasing retention by 18%.",
    "Managed data pipelines using SQL and Python, cleaning and transforming datasets for quarterly strategic reviews.",
  ],
  "Marketing / Growth Associate": [
    "Grew organic Instagram audience from 2,000 to 45,000 followers using targeted content strategy and influencer collaboration.",
    "Optimized landing page conversion funnel through A/B testing, increasing lead generation by 52% over 3 months.",
    "Managed ₦5M monthly ad spend across Facebook and Google Ads, maintaining 3.8x ROAS across campaigns.",
  ],
  "Operations / Supply Chain Lead": [
    "Streamlined procurement process for 12 vendors, reducing delivery lead times from 14 days to 6 days.",
    "Implemented inventory tracking system reducing stockouts by 60% and overstock costs by 25%.",
    "Coordinated logistics across 8 Nigerian states during peak season, maintaining 98.5% on-time delivery rate.",
  ],
  "HR / People Operations": [
    "Managed NYSC orientation onboarding for 80+ corps members, reducing time-to-productivity by 50%.",
    "Implemented employee satisfaction surveys, identifying retention drivers and improving engagement scores by 22%.",
    "Coordinated recruitment campaigns filling 15 open roles in 30 days with 95% candidate satisfaction ratings.",
  ],
  "Remote USD / Freelance Tech": [
    "Delivered 12 international client websites with 100% on-time delivery, earning 5-star reviews across 3 continents.",
    "Managed remote collaboration across time zones using GitHub Actions and CI/CD pipelines, reducing deployment errors by 70%.",
    "Maintained $2,500/month recurring contract revenue through proactive client retention and upsell strategies.",
  ],
};

// Mini layout glyphs for the CV template picker
const TemplateGlyph = ({ id, active }: { id: CvTemplateId; active: boolean }) => {
  switch (id) {
    case "navysidebar":
      return (
        <div className="w-5 h-4 rounded-sm overflow-hidden flex flex-col">
          <div className="h-1.5 bg-[#1D395D] shrink-0 relative">
            <div className="absolute left-0.5 bottom-0 h-px w-1.5 bg-[#C8A35E]" />
          </div>
          <div className="flex-1 flex">
            <div className="w-[38%] bg-[#D5DEE8]" />
            <div className="flex-1 bg-slate-100" />
          </div>
        </div>
      );
    case "sidebar":
      return (
        <div className="flex gap-0.5 items-start">
          <div className={`w-1.5 h-4 rounded-sm ${active ? "bg-white/50" : "bg-slate-600"}`} />
          <div className="space-y-0.5">
            <div className={`h-0.5 w-4 ${active ? "bg-white/80" : "bg-slate-500"}`} />
            <div className={`h-0.5 w-3 ${active ? "bg-white/40" : "bg-slate-600"}`} />
            <div className={`h-0.5 w-3.5 ${active ? "bg-white/40" : "bg-slate-600"}`} />
          </div>
        </div>
      );
    case "navy":
      return (
        <div className="w-5 h-4 rounded-sm overflow-hidden flex flex-col">
          <div className="h-1.5 bg-[#17304C] shrink-0" />
          <div className="flex-1 flex gap-0.5 p-0.5 items-start">
            <div className="w-1 flex-1 bg-slate-400" />
            <div className="w-1.5 flex-1 bg-slate-300" />
          </div>
        </div>
      );
    case "serif":
      return (
        <div className="w-5 h-4 rounded-sm bg-slate-100 flex flex-col items-center justify-center gap-0.5">
          <div className="h-0.5 w-3 bg-slate-500" />
          <div className="w-full flex gap-0.5 px-0.5">
            <div className="h-1.5 flex-1 bg-slate-300" />
            <div className="h-1.5 flex-1 bg-slate-200" />
          </div>
        </div>
      );
    case "banded":
      return (
        <div className="w-5 h-4 flex flex-col gap-0.5 justify-center">
          <div className="h-1 w-full bg-slate-300 rounded-sm" />
          <div className="h-0.5 w-3/4 bg-slate-400" />
          <div className="h-1 w-full bg-slate-300 rounded-sm" />
        </div>
      );
    case "clean":
      return (
        <div className="w-5 h-4 space-y-0.5 pt-0.5">
          <div className="h-0.5 w-3 bg-emerald-500" />
          <div className="h-0.5 w-full bg-slate-400" />
          <div className="h-0.5 w-4/5 bg-slate-500" />
        </div>
      );
    case "compact":
      return (
        <div className="w-5 h-4 flex flex-col gap-0.5 justify-center">
          <div className="h-0.5 w-full bg-emerald-500" />
          <div className="h-0.5 w-full bg-slate-400" />
          <div className="h-0.5 w-3/4 bg-slate-400" />
          <div className="h-0.5 w-2/3 bg-slate-500" />
        </div>
      );
  }
};

export default function DocumentStudio({
  surface = "full",
  forcedDocumentType,
}: {
  surface?: "full" | "finalise";
  forcedDocumentType?: DocType;
} = {}) {
  const [documentType, setDocumentType] = useState<DocType>(forcedDocumentType || "cv");
  const [mode, setMode] = useState<"paste_cv" | "fill_form">("fill_form");

  // Common fields
  const sampleDefaults = surface !== "finalise";
  const [fullName, setFullName] = useState(sampleDefaults ? "Chioma Blessing Eze" : "");
  const [email, setEmail] = useState(sampleDefaults ? "chioma.eze@gmail.com" : "");
  const [phone, setPhone] = useState(sampleDefaults ? "+234 803 456 7890" : "");
  const [location, setLocation] = useState(sampleDefaults ? "Lagos, Nigeria" : "");
  const [website, setWebsite] = useState("");
  const [targetRole, setTargetRole] = useState(sampleDefaults ? "Graduate Trainee / Banking Analyst" : "");
  const [targetCompany, setTargetCompany] = useState(sampleDefaults ? "Access Bank / PwC Nigeria" : "");
  const [experienceLevel, setExperienceLevel] = useState("entry");
  const [skills, setSkills] = useState("Financial Modeling, Data Analysis, SQL, Agile, Stakeholder Management");
  const [details, setDetails] = useState("First Class Honours in Economics (UI), completed NYSC, led campus analytical research.");

  // Option 1: Paste Previous CV
  const [pastedCV, setPastedCV] = useState("");
  const [showCorrectionPrompt, setShowCorrectionPrompt] = useState(false);
  const [correctionNote, setCorrectionNote] = useState("");

  // File upload for previous CV (PDF / Word)
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [uploadStatus, setUploadStatus] = useState<"idle" | "reading" | "done" | "error">("idle");

  // Option 2: Fill form - Job Experience entries
  interface JobEntry {
    id: string;
    title: string;
    company: string;
    entryMonth: string;
    entryYear: string;
    exitMonth: string;
    exitYear: string;
    descriptions: string[];
    current?: boolean;
  }
  const [jobEntries, setJobEntries] = useState<JobEntry[]>([
    { id: "1", title: "NYSC PPA Analyst", company: "Federal Ministry of Finance", entryMonth: "Aug", entryYear: "2023", exitMonth: "Jul", exitYear: "2024", descriptions: ["Processed daily financial records for government accounts.", "Supported audit documentation and reconciliation tasks."] },
  ]);


  // Education fields (structured)
  const [educationFields, setEducationFields] = useState([
    { institution: "University of Ibadan (UI)", course: "B.Sc. Economics", qualification: "First Class Honours (CGPA 4.86)", graduationMonth: "June", graduationYear: "2023" },
  ]);

  // Certification fields (structured)
  const [certificationFields, setCertificationFields] = useState([
    { issuingOrg: "National Youth Service Corps (NYSC)", courseName: "Discharge Certificate", issueMonth: "March", issueYear: "2024" },
  ]);
  const [customSections, setCustomSections] = useState<Array<{ heading: string; content: string }>>([]);

  // Each document type keeps its own template choice.
  const [cvTemplate, setCvTemplate] = useState<CvTemplateId>("sidebar");
  const [coverLetterTemplate, setCoverLetterTemplate] = useState<LetterTemplateId>("clean");
  const [personalStatementTemplate, setPersonalStatementTemplate] = useState<LetterTemplateId>("serif");
  const [viewMode, setViewMode] = useState<"layout" | "raw">("layout");

  const buildCvData = (): CvData => ({
    fullName: fullName || "Your Name",
    title: targetRole || "Professional",
    phone,
    email,
    location,
    website: website || (fullName ? "linkedin.com/in/" + fullName.toLowerCase().replace(/\s+/g, "") : ""),
    profile: details || `Results-driven ${targetRole || "professional"} ready to make a measurable impact in a growing organisation.`,
    skills: skills.split(",").map((s) => s.trim()).filter(Boolean),
    experience: jobEntries.map((j) => ({
      title: j.title || "Job Title",
      company: j.company || "Organisation",
      period:
        [j.entryMonth, j.entryYear].filter(Boolean).join(" ") +
        " — " +
        (j.current ? "Present" : j.exitMonth || j.exitYear ? [j.exitMonth, j.exitYear].filter(Boolean).join(" ") : "Present"),
      bullets: j.descriptions.filter(Boolean),
    })),
    education: educationFields.map((e) => ({
      institution: e.institution || "Institution",
      course: e.course || "Course",
      qualification: e.qualification || "Qualification",
      period: [e.graduationMonth, e.graduationYear].filter(Boolean).join(" "),
    })),
    certifications: certificationFields.map((c) => ({
      org: c.issuingOrg || "Issuing Organisation",
      name: c.courseName || "Certification",
      period: [c.issueMonth, c.issueYear].filter(Boolean).join(" "),
    })),
    customSections: customSections.filter((section) => section.heading.trim() && section.content.trim()),
  });
  const [programOrDegree, setProgramOrDegree] = useState("MSc Global Health & Data Systems");
  const [university, setUniversity] = useState("University of Leeds, United Kingdom");
  const [careerGoals, setCareerGoals] = useState("");
  const [sopDraft, setSopDraft] = useState<Record<string, unknown>>({});
  const [linkedInOptimisations, setLinkedInOptimisations] = useState<Array<{ id: number; title: string }>>([]);
  const [linkedInPassExpiry, setLinkedInPassExpiry] = useState<string | null>(null);

  // Output states
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState("");
  const [generationStep, setGenerationStep] = useState(0);
  const [outputTitle, setOutputTitle] = useState("Chioma Blessing Eze - Professional CV / Resume");
  const [outputContent, setOutputContent] = useState("");
  const [atsScore, setAtsScore] = useState(97);
  const [keywords, setKeywords] = useState<string[]>([]);
  const [theme, setTheme] = useState<ThemeMode>("amber");
  const [isCopied, setIsCopied] = useState(false);
  const [hasGeneratedOnce, setHasGeneratedOnce] = useState(false);

  // ---- Payment-gated downloads ----
  const [isPaid, setIsPaid] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [payPlan, setPayPlan] = useState<"weekly" | "monthly">("monthly");
  const [pendingDownload, setPendingDownload] = useState<DownloadKind | null>(null);
  const [downloading, setDownloading] = useState<DownloadKind | null>(null);
  const [payEmail, setPayEmail] = useState("");
  const [payReference, setPayReference] = useState("");
  const [verifyingPayment, setVerifyingPayment] = useState(false);
  const [startingCheckout, setStartingCheckout] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const autoDownloadStarted = useRef(false);
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authMethod, setAuthMethod] = useState<"password" | "code">("password");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authCode, setAuthCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [authNotice, setAuthNotice] = useState("");
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const googleAuthError = useSyncExternalStore(
    subscribeToGoogleAuthError,
    getGoogleAuthErrorSnapshot,
    getGoogleAuthErrorServerSnapshot
  );
  const visibleAuthError = authError || googleAuthError;
  const [drafts, setDrafts] = useState<Array<{ id: number; documentType: string; title: string; template: string | null; updatedAt: string }>>([]);
  const [activeDraftId, setActiveDraftId] = useState<number | null>(null);
  const [showDraftList, setShowDraftList] = useState(true);
  const [saveStatus, setSaveStatus] = useState("");
  const [authPrompt, setAuthPrompt] = useState<"save" | "tailor" | "download" | "pay" | null>(null);
  const [pendingAfterAuth, setPendingAfterAuth] = useState<DownloadKind | null>(null);
  const draftReady = useRef(false);
  const guestReady = useRef(false);
  const finaliseStarted = useRef(false);
  const [studioReady, setStudioReady] = useState(false);

  const refreshDrafts = async () => {
    const res = await fetch("/api/drafts", { credentials: "include" });
    if (!res.ok) {
      setDrafts([]);
      return;
    }
    const data = await res.json();
    setDrafts(Array.isArray(data.drafts) ? data.drafts : []);
  };

  const submitAuth = async (mode: "login" | "register") => {
    setAuthBusy(true);
    setAuthError("");
    clearGoogleAuthErrorFromUrl();
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: authEmail, password: authPassword }),
      });
      const data = await res.json();
      if (!res.ok || !data.email) {
        throw new Error(data.error || "Could not log in.");
      }
      setAccountEmail(data.email);
      setEmail(data.email);
      setAuthPassword("");
      setAuthCode("");
      setCodeSent(false);
      setAuthNotice("");
      await finishLoginAfterAuth();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Could not log in.");
    } finally {
      setAuthBusy(false);
    }
  };

  const finishLoginAfterAuth = async () => {
    setShowDraftList(false);
    draftReady.current = true;
    const guest = readGuestDraft<StudioSnapshot>();
    if (guest) {
      applyStudioSnapshot(guest);
      try {
        const saved = await fetch("/api/drafts", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            documentType: guest.documentType,
            title: guest.outputTitle || `${guest.fullName} document`,
            template: guest.cvTemplate,
            payload: guest,
          }),
        });
        const savedData = await saved.json();
        if (saved.ok && savedData.id) setActiveDraftId(savedData.id);
      } catch {
        /* dashboard save can retry on the next autosave */
      }
      clearGuestDraft();
    }
    if (authPrompt === "download" || authPrompt === "pay") {
      setPendingDownload(pendingAfterAuth || "pdf");
      setPaymentModalOpen(true);
    }
    setAuthPrompt(null);
    setPendingAfterAuth(null);
    await refreshDrafts();
  };

  const requestLoginCode = async () => {
    setAuthBusy(true);
    setAuthError("");
    setAuthNotice("");
    clearGoogleAuthErrorFromUrl();
    try {
      const res = await fetch("/api/auth/code/request", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: authEmail }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not send the login code.");
      }
      setCodeSent(true);
      setAuthNotice(data.message || "We sent a 6-digit code to that email. It expires in 10 minutes.");
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Could not send the login code.");
    } finally {
      setAuthBusy(false);
    }
  };

  const verifyLoginCode = async () => {
    setAuthBusy(true);
    setAuthError("");
    clearGoogleAuthErrorFromUrl();
    try {
      const res = await fetch("/api/auth/code/verify", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: authEmail, code: authCode }),
      });
      const data = await res.json();
      if (!res.ok || !data.email) {
        throw new Error(data.error || "Could not log in.");
      }
      setAccountEmail(data.email);
      setEmail(data.email);
      setAuthPassword("");
      setAuthCode("");
      setCodeSent(false);
      setAuthNotice("");
      await finishLoginAfterAuth();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Could not log in.");
    } finally {
      setAuthBusy(false);
    }
  };

  const logoutAccount = async () => {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    setAccountEmail(null);
    setDrafts([]);
    setActiveDraftId(null);
    setShowDraftList(true);
    draftReady.current = false;
  };

  const openDraft = async (id: number) => {
    const res = await fetch(`/api/drafts/${id}`, { credentials: "include" });
    const data = await res.json();
    if (!res.ok || !data.payload) {
      setAuthError(data.error || "Could not open that document.");
      return;
    }
    applyStudioSnapshot(data.payload as StudioSnapshot);
    setActiveDraftId(id);
    setShowDraftList(false);
    draftReady.current = true;
  };

  const startNewDocument = async () => {
    setActiveDraftId(null);
    setShowDraftList(false);
    draftReady.current = true;
    if (accountEmail) setEmail(accountEmail);
  };

  const refreshPaidStatus = async () => {
    try {
      if (documentType === "statement_of_purpose" || forcedDocumentType === "statement_of_purpose") {
        const res = await fetch("/api/sop-student-visa/access", { credentials: "include" });
        const data = await res.json();
        setIsPaid(Boolean(data.active));
        return Boolean(data.active);
      }
      const res = await fetch("/api/payments/status", { credentials: "include" });
      const data = await res.json();
      setIsPaid(Boolean(data.paid));
      return Boolean(data.paid);
    } catch {
      setIsPaid(false);
      return false;
    }
  };

  // Initialize sample content
  if (!outputContent && !isGenerating) {
    setOutputContent(`CHIOMA BLESSING EZE
Lagos, Nigeria | +234 803 456 7890 | chioma.eze@gmail.com | linkedin.com/in/chiomaeze

PROFESSIONAL SUMMARY
High-achieving, data-fluent Graduate Trainee & Business Analyst with a First Class Honours degree in Economics from the University of Ibadan. Recognized for exceptional analytical rigour, cross-functional initiative execution, and process modeling. Completed NYSC service with honours; spearheaded digital financial documentation project streamlining monthly reporting by 40%.

PROFESSIONAL EXPERIENCE
NYSC PPA Analyst — Federal Ministry of Finance, Lagos
2023 — 2024
• Processed and reconciled daily transaction batches exceeding ₦50M across branch offices, reducing reconciliation errors by 42%.
• Prepared financial documentation and variance reports supporting quarterly board audit reviews.
• Collaborated with senior analysts to model risk profiles for 200+ small business loan applications.

EDUCATION
B.Sc. Economics — First Class Honours (CGPA 4.86) — University of Ibadan (UI), 2023

CERTIFICATIONS & HONOURS
• NYSC Discharge Certificate (Lagos State Secretariat, 2024)
• Winner, National Undergraduate Financial Literacy Symposium (2022)

KEY PROJECTS
• Revenue Tracking Overhaul (NYSC): Automated reconciliation dashboard reducing manual verification from 14h to 2.5h.
• Campus Investment Club Portfolio: Managed simulated NGX portfolio outperforming benchmark by 18.4%.

CORE COMPETENCIES
Financial Modeling • SQL • Data Analysis • Agile • Stakeholder Management • Process Optimization`);
  }

  const suggestionsForJobTitle = (title: string) => {
    const cleaned = title.trim().toLowerCase();
    const fallback = JOB_DESC_SUGGESTIONS["Graduate Trainee / Banking Analyst"];
    if (!cleaned) return fallback;
    const direct = Object.entries(JOB_DESC_SUGGESTIONS).find(([label]) => {
      const key = label.toLowerCase();
      return cleaned.includes(key) || key.includes(cleaned);
    });
    if (direct) return direct[1];
    const keywordMap: Array<[RegExp, string]> = [
      [/bank|financ|account|audit|trainee|nysc|graduate/, "Graduate Trainee / Banking Analyst"],
      [/software|developer|engineer|programmer|frontend|backend|full[\s-]?stack/, "Software Engineer / Developer"],
      [/design|ux|ui|product/, "Product / UX Designer"],
      [/data|analyst|sql|power\s?bi|dashboard/, "Data Analyst / BI Specialist"],
      [/market|growth|social|brand/, "Marketing / Growth Associate"],
      [/operation|supply|logistic|procurement/, "Operations / Supply Chain Lead"],
      [/hr|people|recruit|talent/, "HR / People Operations"],
      [/freelance|remote|contract/, "Remote USD / Freelance Tech"],
    ];
    for (const [pattern, key] of keywordMap) {
      if (pattern.test(cleaned)) return JOB_DESC_SUGGESTIONS[key] || fallback;
    }
    return fallback;
  };

  const handleAddJobEntry = () => {
    const newId = String(Date.now());
    const suggestions = suggestionsForJobTitle(targetRole);
    setJobEntries([...jobEntries, {
      id: newId,
      title: "",
      company: "",
      entryMonth: "",
      entryYear: "",
      exitMonth: "",
      exitYear: "",
      descriptions: suggestions ? [suggestions[0]] : ["Describe your key achievements with numbers and impact."],
    }]);
  };

  const handleRemoveJobEntry = (id: string) => {
    setJobEntries(jobEntries.filter(j => j.id !== id));
  };

  const handleJobEntryChange = (id: string, field: string, value: string | string[]) => {
    setJobEntries(prev => prev.map(j => j.id === id ? { ...j, [field]: value } : j));
  };

  const handleSuggestDescriptions = (id: string) => {
    const entry = jobEntries.find(j => j.id === id);
    if (!entry) return;
    const suggestions = suggestionsForJobTitle(entry.title || targetRole) || [
      "Streamlined a process that saved time or reduced errors.",
      "Collaborated with a team to deliver a project on time and under budget.",
      "Used data analysis to identify a problem and propose a solution.",
    ];
    handleJobEntryChange(id, "descriptions", suggestions.slice(0, 3));
  };

  const buildFullExperienceBlock = () => {
    return jobEntries.map((job, i) => {
      return `${job.title || "Role Title"} | ${job.company || "Company Name"}\n${(job.entryMonth || "") + (job.entryYear ? " " + job.entryYear : "")} — ${(job.exitMonth || "Present") + (job.exitMonth !== "Present" && job.exitYear ? " " + job.exitYear : "")}\n` + job.descriptions.map(d => `• ${d}`).join("\n");
    }).join("\n\n");
  };

  const buildCVContent = () => {
    const experienceBlock = buildFullExperienceBlock();
    const educationBlock = educationFields.map(ed => `${ed.qualification} — ${ed.course} — ${ed.institution} — Graduation: ${ed.graduationMonth} ${ed.graduationYear}`).join("\n");
    const certificationsBlock = certificationFields.map(cert => `• ${cert.courseName} — ${cert.issuingOrg} — Issue: ${cert.issueMonth} ${cert.issueYear}`).join("\n");
    return `${fullName.toUpperCase()}
${location} | ${phone} | ${email} | linkedin.com/in/${fullName.toLowerCase().replace(/\s+/g, "")}

PROFILE
${details || `Results-driven professional targeting ${targetRole || "their next role"}. Ready to contribute to organizational success with proven Nigerian and international experience.`}

CORE SKILLS
• ${skills ? skills.split(",").map(s => s.trim()).join("\n• ") : "Data Analysis, Financial Modeling, SQL, Agile Methodology, Stakeholder Management, Process Optimization, ATS Keyword Optimization"}

WORK EXPERIENCE
${experienceBlock || "• Key achievements with quantified business outcomes in Nigerian business environment.\n• Cross-functional collaboration improving operational efficiency and reducing errors.\n• Strategic contributions aligned with organizational growth and stakeholder goals."}

EDUCATION
${educationBlock || "First Class Honours — B.Sc. Economics — University of Ibadan (UI) — Graduation: June 2023"}

CERTIFICATIONS
${certificationsBlock || "• NYSC Discharge Certificate — National Youth Service Corps — Issue: March 2024\n• Professional Certification in Agile & Product Strategy — Issue: As Per Record"}
${customSections
  .filter((section) => section.heading.trim() && section.content.trim())
  .map((section) => `\n${section.heading.toUpperCase()}\n${section.content}`)
  .join("\n")}
`;
  };

  const documentTypeLabel =
    documentType === "cover_letter"
      ? "Cover Letter"
      : documentType === "personal_statement"
        ? "Personal Statement"
        : documentType === "statement_of_purpose"
          ? "Statement of Purpose"
          : "CV";

  const selectDocumentType = (nextType: DocType) => {
    setDocumentType(nextType);
    setHasGeneratedOnce(false);
    if (nextType === "cover_letter") {
      setOutputTitle(`${fullName} - Cover Letter for ${targetRole}`);
      setOutputContent(`Dear Hiring Team at ${targetCompany},\n\nGenerate a cover letter to preview and download it here.`);
    } else if (nextType === "personal_statement") {
      setOutputTitle(`${fullName} - Personal Statement for ${university}`);
      setOutputContent(`Generate a personal statement to preview and download it here.`);
    } else if (nextType === "statement_of_purpose") {
      setOutputTitle(`${fullName} - Statement of Purpose for ${university}`);
      setOutputContent(`Generate a statement of purpose to preview and download it here.`);
    } else {
      setOutputTitle(`${fullName} - Professional CV / Resume`);
      setOutputContent(buildCVContent());
    }
  };

  const requireAccount = (reason: "save" | "tailor" | "download" | "pay", downloadKind?: DownloadKind) => {
    if (accountEmail) return true;
    writeGuestDraft(buildStudioSnapshot(downloadKind || "pdf"));
    setAuthPrompt(reason);
    if (downloadKind) setPendingAfterAuth(downloadKind);
    return false;
  };

  const handleGenerateWithPaste = async () => {
    if (!requireAccount("tailor")) return;
    setIsGenerating(true);
    setGenerationStep(1);
    const stepInterval = setInterval(() => setGenerationStep((prev) => (prev < 4 ? prev + 1 : prev)), 450);

    try {
      const combinedText = `CV Paste:\n${pastedCV}\n\nCorrections Requested:\n${correctionNote || "No additional changes requested. Generate complete optimized CV."}`;
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentType,
          fullName: fullName,
          email,
          phone,
          location,
          targetRole: targetRole,
          targetCompany,
          experienceLevel,
          skills: skills.split(",").map(s => s.trim()).filter(Boolean),
          experienceDetails: combinedText,
          education: educationFields.map(ed => `${ed.qualification} — ${ed.course} — ${ed.institution}`).join("; "),
          careerGoals: careerGoals || details,
          programOrDegree,
          university,
        }),
      });
      const data = await res.json();
      clearInterval(stepInterval);
      if (data.content) {
        setOutputTitle(data.title || `${fullName} - ${documentTypeLabel}`);
        setOutputContent(data.content);
        setAtsScore(data.atsScore || 97);
        setKeywords(data.highlightedKeywords || ["Paste CV Enhanced", "ATS Ready"]);
        setHasGeneratedOnce(true);
        confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
      }
    } catch (err) {
      console.error(err);
      clearInterval(stepInterval);
    } finally {
      setIsGenerating(false);
      setGenerationStep(0);
    }
  };

  const handleGenerateWithForm = async () => {
    setIsGenerating(true);
    setGenerateError("");
    setGenerationStep(1);
    const stepInterval = setInterval(() => setGenerationStep((prev) => (prev < 4 ? prev + 1 : prev)), 450);

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentType,
          fullName,
          email,
          phone,
          location,
          targetRole,
          targetCompany,
          experienceLevel,
          skills: skills.split(",").map(s => s.trim()).filter(Boolean),
          experienceDetails: buildFullExperienceBlock() + "\n\nEducation: " + educationFields.map(ed => `${ed.qualification} — ${ed.course} — ${ed.institution}`).join("; "),
          education: educationFields.map(ed => `${ed.qualification} — ${ed.course} — ${ed.institution} — ${ed.graduationMonth} ${ed.graduationYear}`).join("; "),
          careerGoals: careerGoals || details,
          programOrDegree,
          university,
          ...sopDraft,
        }),
      });
      const data = await res.json();
      clearInterval(stepInterval);
      if (res.status === 401 || data.code === "login_required") {
        setAuthPrompt("tailor");
        return;
      }
      if (res.status === 402 || data.code === "payment_required") {
        setPaymentModalOpen(true);
        return;
      }
      if (!res.ok || data.code === "sop_generation_unavailable") {
        setGenerateError(data.error || "We couldn't write your statement just now. Please try again in a minute. You haven't lost your answers or your access.");
        return;
      }
      if (data.content) {
        // Cover letters and personal statements must keep the generated text.
        const nextContent = documentType === "cv" ? buildCVContent() : data.content;
        setOutputTitle(data.title || `${fullName} - ${documentTypeLabel}`);
        setOutputContent(nextContent);
        setAtsScore(Math.max(data.atsScore || 0, 96));
        setKeywords([
          CAREER_LEVEL_LABELS[experienceLevel] || targetRole,
          "ATS Compliant",
          "Quantified Metrics",
          "No References",
          "Job Experience First",
          "Nigerian NYSC Ready",
        ]);
        setHasGeneratedOnce(true);
        confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
      }
    } catch (err) {
      console.error(err);
      clearInterval(stepInterval);
      if (documentType === "statement_of_purpose") {
        setGenerateError("We couldn't write your statement just now. Please try again in a minute. You haven't lost your answers or your access.");
      }
    } finally {
      setIsGenerating(false);
      setGenerationStep(0);
    }
  };

  const saveBlob = (blob: Blob, filename: string) => {
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objUrl;
    a.download = filename;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
  };

  const filenameFromDisposition = (header: string | null, fallback: string) => {
    const match = header?.match(/filename="([^"]+)"/i);
    return match?.[1] || fallback;
  };

  const isLetterDocument =
    documentType === "cover_letter" || documentType === "personal_statement" || documentType === "statement_of_purpose";
  const activeLetterTemplate =
    documentType === "cover_letter" ? coverLetterTemplate : personalStatementTemplate;

  const chooseLetterTemplate = (id: LetterTemplateId) => {
    if (documentType === "cover_letter") setCoverLetterTemplate(id);
    if (documentType === "personal_statement" || documentType === "statement_of_purpose") setPersonalStatementTemplate(id);
  };

  const letterTitle =
    documentType === "cover_letter"
      ? targetRole
      : [programOrDegree, university].filter(Boolean).join(", ");
  const letterHeadlineText =
    documentType === "personal_statement"
      ? `Personal Statement${letterTitle ? ` — ${letterTitle}` : ""}`
      : documentType === "statement_of_purpose"
        ? `Statement of Purpose${letterTitle ? ` — ${letterTitle}` : ""}`
        : targetRole;

  const buildLetterData = (): LetterData => ({
    fullName: fullName || "Your Name",
    address: location,
    phone,
    email,
    website,
    title: letterTitle,
    headline: letterHeadlineText,
    content: outputContent,
    documentType:
      documentType === "statement_of_purpose"
        ? "statement_of_purpose"
        : documentType === "personal_statement"
          ? "personal_statement"
          : "cover_letter",
  });

  const currentTemplateId = (): string => {
    if (documentType === "cover_letter") return coverLetterTemplate;
    if (documentType === "personal_statement" || documentType === "statement_of_purpose") return personalStatementTemplate;
    return cvTemplate;
  };

  const buildExportPayload = (kind: DownloadKind, snapshot?: StudioSnapshot) => {
    if (snapshot?.exportPayload) {
      return { ...snapshot.exportPayload, format: kind };
    }
    if (documentType === "cv" && mode === "fill_form") {
      return { cvData: buildCvData(), template: cvTemplate, format: kind };
    }
    if (documentType === "cover_letter" || documentType === "personal_statement" || documentType === "statement_of_purpose") {
      return {
        letterData: buildLetterData(),
        template: documentType === "cover_letter" ? coverLetterTemplate : personalStatementTemplate,
        documentType,
        format: kind,
      };
    }
    return { title: outputTitle, content: outputContent, format: kind };
  };

  const buildStudioSnapshot = (kind: DownloadKind): StudioSnapshot => ({
    format: kind,
    documentType,
    mode,
    fullName,
    email,
    phone,
    location,
    targetRole,
    targetCompany,
    experienceLevel,
    skills,
    details,
    pastedCV,
    outputTitle,
    outputContent,
    atsScore,
    keywords,
    cvTemplate,
    coverLetterTemplate,
    personalStatementTemplate,
    programOrDegree,
    university,
    careerGoals,
    website,
    jobEntries,
    educationFields,
    certificationFields,
    customSections,
    exportPayload:
      documentType === "cv" && mode === "fill_form"
        ? { cvData: buildCvData(), template: cvTemplate, format: kind }
        : documentType === "cover_letter" || documentType === "personal_statement" || documentType === "statement_of_purpose"
          ? {
              letterData: buildLetterData(),
              template: documentType === "cover_letter" ? coverLetterTemplate : personalStatementTemplate,
              documentType,
              format: kind,
            }
          : { title: outputTitle, content: outputContent, format: kind },
  });

  const applyStudioSnapshot = (snapshot: StudioSnapshot) => {
    if (snapshot.documentType) setDocumentType(snapshot.documentType);
    if (snapshot.mode) setMode(snapshot.mode);
    if (typeof snapshot.fullName === "string") setFullName(snapshot.fullName);
    if (typeof snapshot.email === "string") setEmail(snapshot.email);
    if (typeof snapshot.phone === "string") setPhone(snapshot.phone);
    if (typeof snapshot.location === "string") setLocation(snapshot.location);
    if (typeof snapshot.website === "string") setWebsite(snapshot.website);
    if (typeof snapshot.targetRole === "string") setTargetRole(snapshot.targetRole);
    if (typeof snapshot.targetCompany === "string") setTargetCompany(snapshot.targetCompany);
    if (typeof snapshot.careerGoals === "string") setCareerGoals(snapshot.careerGoals);
    if (snapshot.experienceLevel) setExperienceLevel(normalizeExperienceLevel(snapshot.experienceLevel));
    if (typeof snapshot.skills === "string") setSkills(snapshot.skills);
    if (typeof snapshot.details === "string") setDetails(snapshot.details);
    if (typeof snapshot.pastedCV === "string") setPastedCV(snapshot.pastedCV);
    if (snapshot.outputTitle) setOutputTitle(snapshot.outputTitle);
    if (snapshot.outputContent) setOutputContent(snapshot.outputContent);
    if (snapshot.atsScore) setAtsScore(snapshot.atsScore);
    if (Array.isArray(snapshot.keywords)) setKeywords(snapshot.keywords);
    if (snapshot.cvTemplate) setCvTemplate(snapshot.cvTemplate);
    if (snapshot.coverLetterTemplate) setCoverLetterTemplate(snapshot.coverLetterTemplate);
    if (snapshot.personalStatementTemplate) setPersonalStatementTemplate(snapshot.personalStatementTemplate);
    if (snapshot.programOrDegree) setProgramOrDegree(snapshot.programOrDegree);
    if (snapshot.university) setUniversity(snapshot.university);
    setSopDraft(snapshot as unknown as Record<string, unknown>);
    if (Array.isArray(snapshot.jobEntries) && snapshot.jobEntries.length) setJobEntries(snapshot.jobEntries);
    if (Array.isArray(snapshot.educationFields) && snapshot.educationFields.length) setEducationFields(snapshot.educationFields);
    if (Array.isArray(snapshot.certificationFields) && snapshot.certificationFields.length) {
      setCertificationFields(snapshot.certificationFields);
    }
    if (Array.isArray(snapshot.customSections)) setCustomSections(snapshot.customSections);
    if (snapshot.outputContent) setHasGeneratedOnce(true);
  };

  // ---- Server-generated file download (fixes silent failures in embedded previews) ----
  const doDownload = async (kind: DownloadKind, snapshot?: StudioSnapshot) => {
    try {
      setDownloading(kind);
      const payload = buildExportPayload(kind, snapshot);

      if (kind === "docx") {
        // Word must come back as a real .docx in this response. The older token
        // flow deleted the file after the first GET, so a retry opened JSON.
        const res = await fetch("/api/export-docx", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.status === 402) {
          const data = await res.json().catch(() => ({}));
          setIsPaid(false);
          setPendingDownload(kind);
          setPaymentModalOpen(true);
          throw new Error(data.error || "Payment required");
        }
        const contentType = res.headers.get("content-type") || "";
        if (!res.ok || contentType.includes("application/json")) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Word export failed");
        }
        const buffer = await res.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
          throw new Error("Word export did not return a .docx file");
        }
        const snapshotType = snapshot?.documentType || documentType;
        const fallbackName =
          snapshotType === "cv" && (snapshot?.mode || mode) === "fill_form"
            ? `${((snapshot?.fullName || fullName) || "Next_Chapter_CV").replace(/\s+/g, "_")}_CV.docx`
            : snapshotType === "cover_letter" || snapshotType === "personal_statement" || snapshotType === "statement_of_purpose"
              ? `${((snapshot?.fullName || fullName) || "Next_Chapter_Document").replace(/\s+/g, "_")}_${snapshotType === "cover_letter" ? "Cover_Letter" : snapshotType === "statement_of_purpose" ? "Statement_of_Purpose" : "Personal_Statement"}.docx`
              : `${((snapshot?.outputTitle || outputTitle) || "Next_Chapter_Document").replace(/\s+/g, "_")}.docx`;
        const filename = filenameFromDisposition(res.headers.get("content-disposition"), fallbackName);
        saveBlob(
          new Blob([buffer], {
            type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          }),
          filename.toLowerCase().endsWith(".docx") ? filename : `${filename}.docx`
        );
        confetti({ particleCount: 45, spread: 60, origin: { y: 0.6 } });
        return;
      }

      const res = await fetch("/api/export", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.status === 402) {
        setIsPaid(false);
        setPendingDownload(kind);
        setPaymentModalOpen(true);
        throw new Error(data.error || "Payment required");
      }
      if (!res.ok || !data.token) throw new Error(data.error || "Export failed");
      const url = `/api/export?token=${encodeURIComponent(data.token)}`;
      const fileRes = await fetch(url, { credentials: "include" });
      if (!fileRes.ok) throw new Error("Fetch blocked");
      const buffer = await fileRes.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const isPdf = bytes.length >= 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
      if (!isPdf) throw new Error("PDF export did not return a PDF file");
      saveBlob(new Blob([buffer], { type: "application/pdf" }), data.filename || "Next_Chapter_CV.pdf");
      confetti({ particleCount: 45, spread: 60, origin: { y: 0.6 } });
    } catch (err) {
      console.error(err);
      if (!(err instanceof Error && err.message === "Payment required")) {
        alert("Download failed. Please try again.");
      }
    } finally {
      setDownloading(null);
    }
  };

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/auth/me", { credentials: "include" });
        const data = await res.json();
        setGoogleEnabled(Boolean(data.googleEnabled));
        if (data.loggedIn && data.email) {
          setAccountEmail(data.email);
          const guest = readGuestDraft<StudioSnapshot>();
          if (guest) {
            applyStudioSnapshot(guest);
            setShowDraftList(false);
            draftReady.current = true;
            try {
              await fetch("/api/drafts", {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  documentType: guest.documentType,
                  title: guest.outputTitle || `${guest.fullName} document`,
                  template: guest.cvTemplate,
                  payload: guest,
                }),
              });
              clearGuestDraft();
            } catch {
              /* keep the restored answers even if dashboard save fails */
            }
          } else {
            await refreshDrafts();
          }
          try {
            const linkedInRes = await fetch("/api/linkedin-optimiser/optimisations", { credentials: "include" });
            if (linkedInRes.ok) {
              const linkedInData = await linkedInRes.json();
              setLinkedInOptimisations(Array.isArray(linkedInData.optimisations) ? linkedInData.optimisations : []);
              setLinkedInPassExpiry(linkedInData.access?.expiresAt || null);
            }
          } catch {
            /* LinkedIn history is optional when the service flag is off */
          }
          const resume = readAuthResume();
          const resumePath = resume?.path || "";
          if (resume?.action && resumePath.startsWith(window.location.pathname)) {
            clearAuthResume();
            const [reason, kind] = resume.action.split(":");
            if (reason === "download" || reason === "pay") {
              setPendingDownload(kind === "docx" ? "docx" : "pdf");
              setPaymentModalOpen(true);
            }
          }
          setStudioReady(true);
        } else {
          const guest = readGuestDraft<StudioSnapshot>();
          if (guest) applyStudioSnapshot(guest);
          setShowDraftList(false);
          guestReady.current = true;
        }
        setStudioReady(true);
      } catch {
        setAccountEmail(null);
        const guest = readGuestDraft<StudioSnapshot>();
        if (guest) applyStudioSnapshot(guest);
        setShowDraftList(false);
        guestReady.current = true;
        setStudioReady(true);
      }
    })();
  }, []);

  useEffect(() => {
    if (surface !== "finalise" || !studioReady || finaliseStarted.current) return;
    if (outputContent) return;
    finaliseStarted.current = true;
    const timer = window.setTimeout(() => {
      if (mode === "paste_cv") void handleGenerateWithPaste();
      else void handleGenerateWithForm();
    }, 0);
    return () => window.clearTimeout(timer);
    // Generate once the saved builder draft has been restored.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [surface, studioReady, mode, outputContent]);

  useEffect(() => {
    if (!accountEmail || showDraftList || !draftReady.current) return;
    const timer = window.setTimeout(() => {
      const snapshot = buildStudioSnapshot("pdf");
      void (async () => {
        try {
          const res = await fetch("/api/drafts", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              id: activeDraftId || undefined,
              documentType,
              title: outputTitle || `${fullName} document`,
              template: currentTemplateId(),
              payload: snapshot,
            }),
          });
          const data = await res.json();
          if (res.ok && data.id) {
            setActiveDraftId(data.id);
            setSaveStatus("Saved");
            await refreshDrafts();
          }
        } catch {
          setSaveStatus("Could not save");
        }
      })();
    }, 1200);
    return () => window.clearTimeout(timer);
    // Autosave the open draft after the person pauses typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    accountEmail,
    showDraftList,
    activeDraftId,
    documentType,
    mode,
    fullName,
    email,
    phone,
    location,
    targetRole,
    targetCompany,
    experienceLevel,
    skills,
    details,
    pastedCV,
    outputTitle,
    outputContent,
    cvTemplate,
    coverLetterTemplate,
    personalStatementTemplate,
    programOrDegree,
    university,
    jobEntries,
    educationFields,
    certificationFields,
    customSections,
  ]);

  useEffect(() => {
    if (accountEmail || !guestReady.current) return;
    const timer = window.setTimeout(() => {
      const existing = readGuestDraft<Record<string, unknown>>() || {};
      writeGuestDraft({ ...existing, ...buildStudioSnapshot("pdf") });
    }, 600);
    return () => window.clearTimeout(timer);
    // Keep the guest draft in the browser until the visitor logs in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    accountEmail,
    documentType,
    mode,
    fullName,
    email,
    phone,
    location,
    targetRole,
    targetCompany,
    experienceLevel,
    skills,
    details,
    pastedCV,
    outputTitle,
    outputContent,
    cvTemplate,
    coverLetterTemplate,
    personalStatementTemplate,
    programOrDegree,
    university,
    jobEntries,
    educationFields,
    certificationFields,
    customSections,
  ]);

  useEffect(() => {
    let cancelled = false;
    try {
      localStorage.removeItem("nextchapter_paid");
      localStorage.removeItem("nextchapter_plan");
    } catch {
      /* storage unavailable */
    }

    const params = new URLSearchParams(window.location.search);
    const returnedRef = params.get("reference") || params.get("trxref");

    const readLocalPending = (): StudioSnapshot | null => {
      try {
        const raw = localStorage.getItem(PENDING_CHECKOUT_KEY);
        if (!raw) return null;
        return JSON.parse(raw) as StudioSnapshot;
      } catch {
        return null;
      }
    };

    void (async () => {
      try {
        const sopFlow = forcedDocumentType === "statement_of_purpose";
        const res = await fetch(sopFlow ? "/api/sop-student-visa/access" : "/api/payments/status", { credentials: "include" });
        const data = await res.json();
        if (!cancelled) setIsPaid(Boolean(sopFlow ? data.active : data.paid));
      } catch {
        if (!cancelled) setIsPaid(false);
      }

      if (!returnedRef || cancelled) return;
      setPayReference(returnedRef);
      setVerifyingPayment(true);
      setPaymentModalOpen(true);
      try {
        const res = await fetch(forcedDocumentType === "statement_of_purpose" ? "/api/sop-student-visa/verify" : "/api/payments/verify", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reference: returnedRef }),
        });
        const data = await res.json();
        if (cancelled) return;
        if (res.ok && data.paid) {
          setIsPaid(true);
          setPaymentModalOpen(false);
          setPaymentError("");
          const serverPayload = data.pending?.payload as StudioSnapshot | undefined;
          const localPayload = readLocalPending();
          const snapshot =
            serverPayload && typeof serverPayload === "object" && serverPayload.exportPayload
              ? serverPayload
              : localPayload;
          if (snapshot) applyStudioSnapshot(snapshot);
          const format = (data.pending?.format || snapshot?.format || null) as DownloadKind | null;
          window.history.replaceState({}, "", window.location.pathname);
          document.getElementById("studio")?.scrollIntoView({ behavior: "smooth" });
          if (format && !autoDownloadStarted.current) {
            autoDownloadStarted.current = true;
            await doDownload(format, snapshot || undefined);
          }
          try {
            localStorage.removeItem(PENDING_CHECKOUT_KEY);
          } catch {
            /* storage unavailable */
          }
        } else {
          setPaymentError(data.error || "Payment could not be confirmed.");
        }
      } catch {
        if (!cancelled) setPaymentError("Payment could not be confirmed. Please try again.");
      } finally {
        if (!cancelled) setVerifyingPayment(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // Return handling runs once on mount after Paystack redirects back.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- Payment gate: create freely, pay to download ----
  const requestDownload = async (kind: DownloadKind) => {
    if (!requireAccount("download", kind)) return;
    const paid = isPaid || (await refreshPaidStatus());
    if (paid) {
      doDownload(kind);
      return;
    }
    setPendingDownload(kind);
    setPaymentError("");
    setPaymentModalOpen(true);
  };

  const startPaystackCheckout = async () => {
    if (!requireAccount("pay", pendingDownload || "pdf")) return;
    const kind = pendingDownload || "pdf";
    const checkoutEmail = (accountEmail || payEmail).trim();
    if (!checkoutEmail.includes("@")) {
      setPaymentError("Enter the email address you want on the Paystack receipt.");
      return;
    }
    setStartingCheckout(true);
    setPaymentError("");
    try {
      const snapshot = buildStudioSnapshot(kind);
      try {
        localStorage.setItem(PENDING_CHECKOUT_KEY, JSON.stringify(snapshot));
      } catch {
        /* storage unavailable */
      }
      const res = await fetch(documentType === "statement_of_purpose" ? "/api/sop-student-visa/checkout" : "/api/payments/initialize", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan: payPlan,
          email: checkoutEmail,
          format: kind,
          documentType,
          payload: snapshot,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.authorizationUrl) {
        throw new Error(data.error || "Paystack checkout could not be started.");
      }
      window.location.href = data.authorizationUrl;
    } catch (err) {
      setPaymentError(err instanceof Error ? err.message : "Paystack checkout could not be started.");
      setStartingCheckout(false);
    }
  };

  const confirmPaid = async () => {
    setVerifyingPayment(true);
    setPaymentError("");
    try {
      const res = await fetch(documentType === "statement_of_purpose" ? "/api/sop-student-visa/verify" : "/api/payments/verify", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reference: payReference.trim() || undefined,
          email: payEmail.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.paid) {
        throw new Error(data.error || "Payment could not be confirmed.");
      }
      setIsPaid(true);
      const kind = pendingDownload || "pdf";
      setPendingDownload(null);
      setPaymentModalOpen(false);
      await doDownload(kind);
    } catch (err) {
      setIsPaid(false);
      setPaymentError(err instanceof Error ? err.message : "Payment could not be confirmed.");
    } finally {
      setVerifyingPayment(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(outputContent);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2500);
  };

  return (
    <section id="studio" className="py-12 sm:py-16 relative scroll-mt-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        {surface !== "finalise" ? (
        <div className="text-center max-w-2xl mx-auto mb-8">
          <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
            Build your document
          </h2>
          <p className="mt-3 text-base text-slate-300">
            Choose a document, pick your experience level, fill in your details, select a template, then download.
          </p>
        </div>
        ) : (
        <div className="text-center max-w-2xl mx-auto mb-8">
          <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">Finalise and download</h1>
          <p className="mt-3 text-base text-slate-300">
            Review your document, then save or download. You can create it without an account. Log in is only needed to save, download, or pay.
          </p>
        </div>
        )}

        {surface !== "finalise" ? (
        <div className="max-w-4xl mx-auto mb-6">
          <p className="text-center text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Choose a document</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {([
              { id: "cv" as const, label: "CV", desc: "ATS resume for job applications" },
              { id: "cover_letter" as const, label: "Cover letter", desc: "Targeted letter for a specific employer" },
              { id: "personal_statement" as const, label: "Personal statement", desc: "Scholarship, MSc, or visa statement" },
              { id: "statement_of_purpose" as const, label: "Statement of Purpose", desc: "Academic and programme goals, motivation, and future plans" },
            ]).map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => {
                  selectDocumentType(option.id);
                  setShowDraftList(false);
                  draftReady.current = true;
                  guestReady.current = true;
                }}
                className={`p-4 rounded-2xl text-left border transition-all ${
                  documentType === option.id
                    ? "bg-amber-500/15 border-amber-500/50 shadow-lg shadow-amber-900/20"
                    : "glass-panel border-white/10 hover:border-amber-500/30"
                }`}
              >
                <h3 className="text-sm font-bold text-white">{option.label}</h3>
                <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">{option.desc}</p>
              </button>
            ))}
          </div>
        </div>
        ) : null}

        {surface !== "finalise" ? <TemplateGallery /> : null}

        {!accountEmail && !authPrompt ? (
          <div className="max-w-3xl mx-auto mb-6 text-center text-sm text-slate-300">
            Start building now. Create a free account when you want to save, tailor, download, or pay.
            <button type="button" onClick={() => setAuthPrompt("save")} className="ml-2 text-amber-400 font-bold hover:text-amber-300">
              Log in
            </button>
          </div>
        ) : null}

        {authPrompt && !accountEmail ? (
          <div className="max-w-md mx-auto mb-8 glass-panel rounded-2xl p-6 border border-white/10">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-400 mb-2">
              {authPrompt === "save"
                ? "Log in to save your work"
                : authPrompt === "tailor"
                  ? "Log in to tailor this document"
                  : authPrompt === "download"
                    ? "Log in to download"
                    : "Log in before payment"}
            </p>
            <h3 className="text-xl font-bold text-white">Log in to keep your work</h3>
            <p className="mt-2 text-sm text-slate-300">
              {googleEnabled
                ? "Use your email and a password, get a one-time code by email, or continue with Gmail. When you come back, your saved CV, cover letter, and personal statement will be here."
                : "Use your email and a password, or get a one-time code by email. When you come back, your saved CV, cover letter, and personal statement will be here."}
            </p>
            {googleEnabled && (
              <a
                href={`/api/auth/google?next=${encodeURIComponent(typeof window === "undefined" ? "/build/cv?step=finalise" : window.location.pathname + window.location.search)}`}
                onClick={() => {
                  writeGuestDraft(buildStudioSnapshot("pdf"));
                  rememberAuthResume(
                    window.location.pathname + window.location.search,
                    `${authPrompt || "save"}:${pendingAfterAuth || pendingDownload || "pdf"}`
                  );
                }}
                className="mt-4 w-full py-3 rounded-xl font-bold text-sm text-slate-900 bg-white hover:bg-slate-100 border border-white/20 flex items-center justify-center gap-2"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className="w-4 h-4">
                  <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.55-5.17 3.55-8.65z" />
                  <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.88-3c-1.08.72-2.47 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.27v3.09A12 12 0 0 0 12 24z" />
                  <path fill="#FBBC05" d="M5.27 14.28A7.2 7.2 0 0 1 4.89 12c0-.79.14-1.56.38-2.28V6.63H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.37l4-3.09z" />
                  <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.6 4.59 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.69 1.27 6.63l4 3.09C6.22 6.86 8.87 4.75 12 4.75z" />
                </svg>
                Continue with Google
              </a>
            )}
            {googleEnabled && (
              <p className="mt-3 text-center text-[11px] uppercase tracking-wider text-slate-400">or use email</p>
            )}
            <div className={`${googleEnabled ? "mt-3" : "mt-4"} grid grid-cols-2 gap-2`}>
              <button type="button" onClick={() => { setAuthMode("login"); setAuthError(""); setAuthNotice(""); clearGoogleAuthErrorFromUrl(); }} className={`py-2 rounded-lg text-sm font-bold ${authMode === "login" ? "bg-amber-600 text-white" : "bg-white/5 text-slate-300"}`}>Log in</button>
              <button type="button" onClick={() => { setAuthMode("register"); setAuthMethod("password"); setCodeSent(false); setAuthError(""); setAuthNotice(""); clearGoogleAuthErrorFromUrl(); }} className={`py-2 rounded-lg text-sm font-bold ${authMode === "register" ? "bg-amber-600 text-white" : "bg-white/5 text-slate-300"}`}>Create account</button>
            </div>
            {authMode === "login" && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button type="button" onClick={() => { setAuthMethod("password"); setAuthError(""); setAuthNotice(""); clearGoogleAuthErrorFromUrl(); }} className={`py-2 rounded-lg text-xs font-bold ${authMethod === "password" ? "bg-white/15 text-white" : "bg-white/5 text-slate-300"}`}>Password</button>
                <button type="button" onClick={() => { setAuthMethod("code"); setAuthError(""); setAuthNotice(""); clearGoogleAuthErrorFromUrl(); }} className={`py-2 rounded-lg text-xs font-bold ${authMethod === "code" ? "bg-white/15 text-white" : "bg-white/5 text-slate-300"}`}>Email code</button>
              </div>
            )}
            <form
              className="mt-4 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (authMode === "login" && authMethod === "code") {
                  if (codeSent) void verifyLoginCode();
                  else void requestLoginCode();
                  return;
                }
                void submitAuth(authMode);
              }}
            >
              <input type="email" value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} placeholder="Email" className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500" />
              {authMode === "register" || authMethod === "password" ? (
                <input type="password" value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} placeholder={authMode === "register" ? "Create a password, 8+ characters" : "Password"} className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500" />
              ) : codeSent ? (
                <input type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={authCode} onChange={(e) => setAuthCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6-digit code" className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500" />
              ) : null}
              {authNotice && <p className="text-xs text-emerald-300">{authNotice}</p>}
              {visibleAuthError && <p className="text-xs text-red-300">{visibleAuthError}</p>}
              <button type="submit" disabled={authBusy} className="w-full py-3 rounded-xl font-bold text-sm text-white bg-amber-600 hover:bg-amber-500 disabled:opacity-60">
                {authBusy
                  ? "Please wait..."
                  : authMode === "register"
                    ? "Create account"
                    : authMethod === "code"
                      ? codeSent
                        ? "Verify code"
                        : "Email me a one-time code"
                      : "Log in"}
              </button>
              {authMode === "login" && authMethod === "code" && codeSent && (
                <button type="button" disabled={authBusy} onClick={() => void requestLoginCode()} className="w-full py-2 rounded-xl text-xs font-bold text-slate-200 bg-white/5 border border-white/10 disabled:opacity-60">
                  Send a new code
                </button>
              )}
            </form>
          </div>
        ) : accountEmail ? (
          <div className="max-w-4xl mx-auto mb-6 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-300">Signed in as <strong className="text-white">{accountEmail}</strong>{saveStatus ? ` · ${saveStatus}` : ""}</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => { setShowDraftList(true); draftReady.current = false; void refreshDrafts(); }} className="px-3 py-2 rounded-lg text-xs font-bold bg-white/5 border border-white/10 text-slate-200">My documents</button>
              <button type="button" onClick={() => void logoutAccount()} className="px-3 py-2 rounded-lg text-xs font-bold bg-white/5 border border-white/10 text-slate-200">Log out</button>
            </div>
          </div>
        ) : null}

        {accountEmail && showDraftList && (
          <div className="max-w-4xl mx-auto mb-8 glass-panel rounded-2xl p-5 border border-white/10">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h3 className="text-lg font-bold text-white">Your saved documents</h3>
              <button type="button" onClick={() => void startNewDocument()} className="px-3 py-2 rounded-lg text-xs font-bold text-white bg-amber-600 hover:bg-amber-500">New document</button>
            </div>
            {(linkedInOptimisations.length > 0 || linkedInPassExpiry) && (
              <div className="mb-4 space-y-2">
                <h4 className="text-sm font-bold text-white">LinkedIn optimisations</h4>
                {linkedInPassExpiry && (
                  <p className="text-[11px] text-slate-400">Pass window ends {new Date(linkedInPassExpiry).toLocaleString()}</p>
                )}
                {linkedInOptimisations.map((item) => (
                  <a
                    key={item.id}
                    href={`/linkedin-profile-optimiser?id=${item.id}`}
                    className="block p-3 rounded-xl border border-white/10 bg-white/[0.03] hover:border-amber-500/40"
                  >
                    <div className="text-sm font-bold text-white">{item.title}</div>
                  </a>
                ))}
              </div>
            )}
            {drafts.length === 0 ? (
              <p className="text-sm text-slate-300">No saved documents yet. Start a new one and it will save automatically.</p>
            ) : (
              <div className="space-y-2">
                {drafts.map((draft) => (
                  <button
                    key={draft.id}
                    type="button"
                    onClick={() => void openDraft(draft.id)}
                    className="w-full text-left p-3 rounded-xl border border-white/10 bg-white/[0.03] hover:border-amber-500/40"
                  >
                    <div className="text-sm font-bold text-white">{draft.title}</div>
                    <div className="text-[11px] text-slate-400 mt-1">
                      {draft.documentType === "cover_letter" ? "Cover Letter" : draft.documentType === "personal_statement" ? "Personal Statement" : draft.documentType === "statement_of_purpose" ? "Statement of Purpose" : "CV"}
                      {draft.template ? ` · ${draft.template}` : ""}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {(!accountEmail || !showDraftList) && (
        <>
        {surface === "finalise" && !outputContent ? (
          <div className="max-w-xl mx-auto mb-6">
            <button
              type="button"
              onClick={() => (mode === "paste_cv" ? void handleGenerateWithPaste() : void handleGenerateWithForm())}
              disabled={isGenerating}
              className="w-full py-3.5 rounded-xl font-bold text-sm text-white bg-amber-600 hover:bg-amber-500 disabled:opacity-70"
            >
              {isGenerating ? "Creating your document..." : "Create my document"}
            </button>
            {generateError ? <p className="mt-3 text-sm text-amber-300">{generateError}</p> : null}
          </div>
        ) : null}
        {surface !== "finalise" ? (
        <>
        {/* Mode Selector - Option 1 vs Option 2 */}
        <div className="max-w-4xl mx-auto mb-8">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMode("paste_cv")}
              className={`p-5 rounded-2xl text-left border transition-all ${
                mode === "paste_cv"
                  ? "bg-amber-500/15 border-amber-500/50 shadow-lg shadow-amber-900/20"
                  : "glass-panel border-white/10 hover:border-amber-500/30"
              }`}
            >
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 mb-3">
                <ClipboardCheck className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white">Option 1: Paste Previous CV</h3>
              <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                Copy and paste your existing CV text. We will ask if you want any additions, corrections, or improvements — then generate a polished, ATS-optimized CV with the correct section order.
              </p>
              {mode === "paste_cv" && (
                <span className="inline-block mt-2 text-[11px] font-bold text-amber-300 bg-amber-500/20 px-2 py-0.5 rounded border border-amber-500/30">
                  Selected
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMode("fill_form")}
              className={`p-5 rounded-2xl text-left border transition-all ${
                mode === "fill_form"
                  ? "bg-amber-500/15 border-amber-500/50 shadow-lg shadow-amber-900/20"
                  : "glass-panel border-white/10 hover:border-amber-500/30"
              }`}
            >
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 mb-3">
                <ClipboardList className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white">Option 2: Fill The Form</h3>
              <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                No previous CV? No problem. Fill in your details with guided profile suggestions and job description suggestions for each role. We build from scratch.
              </p>
              {mode === "fill_form" && (
                <span className="inline-block mt-2 text-[11px] font-bold text-amber-300 bg-amber-500/20 px-2 py-0.5 rounded border border-amber-500/30">
                  Selected
                </span>
              )}
            </button>
          </div>
        </div>
        </>
        ) : null}

        {mode === "paste_cv" ? (
          /* ===== OPTION 1: PASTE CV ===== */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Paste + Correction */}
            <div className={`${surface === "finalise" ? "hidden" : ""} lg:col-span-5 glass-panel rounded-2xl p-5 sm:p-7 border border-white/10 space-y-5 shadow-2xl`}>
              {isLetterDocument && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Full Name</label>
                    <input type="text" value={fullName} onChange={e => setFullName(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500" placeholder="e.g. Chioma Eze" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Address</label>
                    <input type="text" value={location} onChange={e => setLocation(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500" placeholder="e.g. Lagos, Nigeria" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Phone</label>
                    <input type="text" value={phone} onChange={e => setPhone(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500" placeholder="+234 800 000 0000" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Email</label>
                    <input type="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500" placeholder="you@email.com" />
                  </div>
                </div>
              )}
              {/* File Upload for Previous CV — PDF or Word */}
              <div className="p-4 rounded-xl bg-gradient-to-r from-amber-950/30 to-amber-900/20 border border-amber-500/20">
                <label className="block text-xs font-bold uppercase tracking-wider text-amber-300 mb-2 flex items-center gap-1.5">
                  <FileUp className="w-3.5 h-3.5" />
                  Upload Previous CV (PDF or MS Word .docx)
                </label>
                <div className="flex items-center gap-2">
                  <label className="cursor-pointer flex-1">
                    <input
                      type="file"
                      accept=".pdf,.docx,.doc"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setUploadedFile(file);
                        setUploadStatus("reading");
                        try {
                          const form = new FormData();
                          form.set("file", file);
                          const res = await fetch("/api/parse-cv", { method: "POST", body: form, credentials: "include" });
                          const data = await res.json();
                          if (!res.ok || !data.text) {
                            throw new Error(data.error || "Could not read that file.");
                          }
                          setPastedCV(String(data.text).slice(0, 12000));
                          setUploadStatus("done");
                        } catch (err) {
                          setUploadStatus("error");
                          setPastedCV("");
                          alert(err instanceof Error ? err.message : "Could not read that file.");
                        }
                      }}
                      className="hidden"
                    />
                    <span className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition-all shadow-md shadow-amber-600/20">
                      <Upload className="w-3.5 h-3.5" /> Choose PDF / .docx
                    </span>
                  </label>
                  {uploadedFile && (
                    <div className="flex items-center gap-2 text-xs text-slate-300">
                      <span className="font-medium truncate max-w-[120px]">{uploadedFile.name}</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${uploadStatus === "done" ? "bg-amber-500/20 text-amber-300" : "bg-amber-500/20 text-amber-300"}`}>
                        {uploadStatus === "reading" ? "Reading..." : uploadStatus === "done" ? "Analyzed" : uploadStatus}
                      </span>
                      <button type="button" onClick={() => { setUploadedFile(null); setUploadStatus("idle"); }} className="p-0.5 text-red-400 hover:text-red-300"><XCircle className="w-3.5 h-3.5" /></button>
                    </div>
                  )}
                </div>
                <p className="text-[10px] text-amber-300/80 mt-1.5">Upload your CV and the AI will analyze it. You can then request corrections before generating the final version.</p>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2 flex items-center gap-2">
                  <ClipboardCheck className="w-4 h-4 text-amber-400" />
                  Paste Your Existing CV Text (or Edit Uploaded Content)
                </label>
                <textarea
                  rows={8}
                  value={pastedCV}
                  onChange={(e) => setPastedCV(e.target.value)}
                  placeholder="Paste the full text of your current CV or resume here... Include your name, work experience, education, skills, and anything else."
                  className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500 resize-none font-sans leading-relaxed"
                />
              </div>

              {!showCorrectionPrompt ? (
                <button
                  type="button"
                  onClick={() => setShowCorrectionPrompt(true)}
                  className="w-full py-3 rounded-xl font-bold text-xs text-white bg-gradient-to-r from-amber-600 to-amber-600 hover:brightness-110 transition-all flex items-center justify-center gap-2 shadow-lg"
                >
                  <Eye className="w-4 h-4" />
                  <span>Review & Request Corrections Before Generating</span>
                </button>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2 flex items-center gap-2">
                      <Wand2 className="w-4 h-4 text-amber-400" />
                      Anything You Want To Add, Fix, Or Change?
                    </label>
                    <textarea
                      rows={4}
                      value={correctionNote}
                      onChange={(e) => setCorrectionNote(e.target.value)}
                      placeholder="For example: 'Make my NYSC project sound more impactful', 'Add a personal summary about data analysis', 'Change the education section to start with B.Sc. not secondary school', 'Remove references section', 'Add metrics to the second job role'..."
                      className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-amber-500/30 text-white text-sm focus:outline-none focus:border-amber-400 resize-none font-sans leading-relaxed"
                    />
                    <div className="mt-2 text-[11px] text-amber-300 flex items-center gap-1.5">
                      <Lightbulb className="w-3 h-3" />
                      <span>Tell us exactly what should change — we will apply it before generating.</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleGenerateWithPaste}
                    disabled={isGenerating || !pastedCV.trim()}
                    className="w-full py-3.5 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-amber-500 to-amber-600 hover:brightness-110 active:scale-[0.99] transition-all flex items-center justify-center gap-2 shadow-xl shadow-amber-600/20 disabled:opacity-50"
                  >
                    {isGenerating ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin text-white" />
                        <span>Applying Corrections & Generating...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>
                          {documentType === "cover_letter"
                            ? "Generate Cover Letter (PDF + Word)"
                            : documentType === "personal_statement"
                              ? "Generate Personal Statement (PDF + Word)"
                              : documentType === "statement_of_purpose"
                                ? "Generate Statement of Purpose (PDF + Word)"
                                : "Generate Corrected CV (PDF + Word)"}
                        </span>
                      </>
                    )}
                  </button>
                </>
              )}
            </div>

            {/* Right: Preview */}
            <div className={`${surface === "finalise" ? "lg:col-span-12" : "lg:col-span-7"} space-y-4`}>
              <div className="glass-panel rounded-2xl p-4 border border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-300 font-black">{atsScore}%</div>
                  <div>
                    <div className="text-xs font-bold text-white">ATS Readiness Score</div>
                    <div className="text-[11px] text-slate-400">Paste Enhanced & Corrected</div>
                  </div>
                </div>
                {isLetterDocument ? (
                <div className="flex flex-wrap items-center gap-1.5 bg-black/40 p-1.5 rounded-xl border border-white/10">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500 px-1">
                    {documentType === "cover_letter" ? "Cover Letter Format:" : documentType === "statement_of_purpose" ? "Statement of Purpose Format:" : "Personal Statement Format:"}
                  </span>
                  {LETTER_TEMPLATES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => chooseLetterTemplate(t.id)}
                      title={`${t.name} — ${t.description}`}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1.5 transition-all border ${
                        activeLetterTemplate === t.id
                          ? "bg-amber-600 text-white border-amber-400 shadow-md shadow-amber-600/30"
                          : "text-slate-400 hover:text-white bg-white/5 border-white/10 hover:border-amber-500/40"
                      }`}
                    >
                      <TemplateGlyph id={t.id} active={activeLetterTemplate === t.id} />
                      <span>{t.name}</span>
                    </button>
                  ))}
                </div>
                ) : (
                <div className="flex gap-2">
                  <button onClick={() => setTheme("amber")} className={`px-2 py-1 text-xs rounded-md font-medium ${theme === "amber" ? "bg-amber-600 text-white" : "text-slate-400 bg-white/5"}`}>Amber</button>
                  <button onClick={() => setTheme("classic")} className={`px-2 py-1 text-xs rounded-md font-medium ${theme === "classic" ? "bg-slate-600 text-white" : "text-slate-400 bg-white/5"}`}>Classic</button>
                  <button onClick={() => setTheme("minimal")} className={`px-2 py-1 text-xs rounded-md font-medium ${theme === "minimal" ? "bg-neutral-700 text-white" : "text-slate-400 bg-white/5"}`}>Minimal</button>
                </div>
                )}
              </div>

              <div className={`document-preview rounded-2xl ${isLetterDocument ? "bg-white text-slate-900 border-white/20 p-0" : `p-6 sm:p-8 ${theme === "amber" ? "bg-white text-slate-900 border-amber-500/40" : theme === "classic" ? "bg-slate-50 text-slate-900 border-slate-300" : "bg-neutral-50 text-neutral-900 border-neutral-300"}`} border shadow-2xl relative min-h-[480px] max-h-[640px] overflow-y-auto`}>
                {!isLetterDocument && (
                <div className={`absolute top-0 left-0 right-0 h-2 ${theme === "amber" ? "bg-amber-500" : theme === "classic" ? "bg-amber-600" : "bg-amber-700"}`} />
                )}
                <div className={`flex items-center justify-between border-b border-slate-300 pb-3 mb-4 ${isLetterDocument ? "px-5 sm:px-7 pt-3.5" : ""}`}>
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                    <Edit3 className="w-3.5 h-3.5 text-amber-600" />
                    <span>
                      {isLetterDocument
                        ? `Live Preview • ${LETTER_TEMPLATES.find((t) => t.id === activeLetterTemplate)?.name}`
                        : "Paste Enhanced • Ready to Export"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {isLetterDocument && (
                      <button
                        type="button"
                        onClick={() => setViewMode(viewMode === "layout" ? "raw" : "layout")}
                        className="text-[11px] font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-md border border-amber-200 hover:bg-amber-100"
                      >
                        {viewMode === "layout" ? "Edit Raw Text" : "View Layout"}
                      </button>
                    )}
                    <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                      {isLetterDocument ? documentTypeLabel : "CV • READY"}
                    </span>
                  </div>
                </div>
                {isLetterDocument && viewMode === "layout" ? (
                  <LetterPreview data={buildLetterData()} template={activeLetterTemplate} />
                ) : (
                <textarea value={outputContent} onChange={e => setOutputContent(e.target.value)} rows={16} className={`w-full bg-transparent font-sans text-xs sm:text-sm leading-relaxed text-slate-800 focus:outline-none resize-none selection:bg-amber-100 ${isLetterDocument ? "px-5 sm:px-7 pb-6" : ""}`} />
                )}
              </div>

              <div className="p-4 sm:p-5 rounded-2xl glass-panel-elevated border border-amber-500/30 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex flex-col">
                  <span className="text-xs font-bold uppercase tracking-wide text-amber-400 flex items-center gap-1.5">
                    <FileCheck className="w-4 h-4" /> Ready for Recruiters
                  </span>
                  {isPaid ? (
                    <span className="text-xs text-slate-300 flex items-center gap-1"><Unlock className="w-3 h-3 text-amber-400" /> Downloads unlocked — enjoy!</span>
                  ) : (
                    <span className="text-xs text-amber-300 flex items-center gap-1"><Lock className="w-3 h-3" /> Subscribers only — pay to download PDF & Word</span>
                  )}
                </div>
                <div className="flex gap-2.5 w-full sm:w-auto">
                  <button onClick={() => requestDownload("pdf")} disabled={downloading === "pdf"} className="flex-1 px-4 py-3 rounded-xl font-bold text-xs text-white bg-gradient-to-r from-amber-600 to-amber-500 shadow-lg shadow-amber-600/30 active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-60">{downloading === "pdf" ? <RefreshCw className="w-4 h-4 animate-spin text-amber-100" /> : isPaid ? <Download className="w-4 h-4 text-amber-200" /> : <Lock className="w-4 h-4 text-amber-200" />}<span>{downloading === "pdf" ? "Preparing..." : "Download PDF"}</span></button>
                  <button onClick={() => requestDownload("docx")} disabled={downloading === "docx"} className="flex-1 px-4 py-3 rounded-xl font-bold text-xs text-white bg-blue-700 hover:bg-blue-600 active:scale-95 transition-all shadow-lg shadow-blue-700/30 flex items-center justify-center gap-2 disabled:opacity-60">{downloading === "docx" ? <RefreshCw className="w-4 h-4 animate-spin text-blue-100" /> : isPaid ? <FileSpreadsheet className="w-4 h-4 text-blue-200" /> : <Lock className="w-4 h-4 text-blue-200" />}<span>{downloading === "docx" ? "Preparing..." : "Download MS Word (.docx)"}</span></button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* ===== OPTION 2: FILL FORM ===== */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Form */}
            <div className={`${surface === "finalise" ? "hidden" : ""} lg:col-span-5 glass-panel rounded-2xl p-5 sm:p-7 border border-white/10 space-y-5 shadow-2xl`}>
              {/* Career level, replacing the old job-type profile grid */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2 flex items-center gap-1.5">
                  <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
                  How long have you been working?
                </label>
                <p className="text-[11px] text-slate-400 mb-2">Choose the career level that matches your experience.</p>
                <div className="grid grid-cols-2 gap-2">
                  {CAREER_LEVELS.map((level) => (
                    <button
                      key={level.id}
                      type="button"
                      onClick={() => setExperienceLevel(level.id)}
                      className={`text-left p-2.5 rounded-xl border transition-all ${
                        normalizeExperienceLevel(experienceLevel) === level.id
                          ? "bg-amber-500/20 border-amber-400/60 text-amber-300 shadow-md"
                          : "bg-white/[0.03] border-white/10 text-slate-300 hover:border-amber-500/30 hover:text-white"
                      }`}
                    >
                      <div className="text-[12px] font-bold leading-tight">{level.label}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">{level.hint}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Basic Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Full Name</label>
                  <input type="text" value={fullName} onChange={e => setFullName(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500" placeholder="e.g. Chioma Eze" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Phone</label>
                  <input type="text" value={phone} onChange={e => setPhone(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500" placeholder="+234 800 000 0000" />
                </div>
              </div>

              {isLetterDocument && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Email</label>
                  <input type="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500" placeholder="you@email.com" />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">{isLetterDocument ? "Address" : "Location"}</label>
                  <input type="text" value={location} onChange={e => setLocation(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500" placeholder="e.g. Lagos, Nigeria" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Target Employer</label>
                  <input type="text" value={targetCompany} onChange={e => setTargetCompany(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500" placeholder="e.g. Access Bank / Moniepoint" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Target Role</label>
                <input type="text" value={targetRole} onChange={e => setTargetRole(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500" placeholder="e.g. Graduate Trainee / Banking Analyst" />
              </div>

              {/* Job Experience Entries */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                    <ArrowDownUp className="w-3.5 h-3.5 text-amber-400" />
                    Job Experience (First Section — No References)
                  </label>
                  <button type="button" onClick={handleAddJobEntry} className="p-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs"><Plus className="w-3.5 h-3.5" /></button>
                </div>
                <div className="space-y-3">
                  {jobEntries.map((entry) => (
                    <div key={entry.id} className="p-3 rounded-xl bg-white/[0.04] border border-white/10 hover:border-amber-500/30 transition-all relative">
                      <button type="button" onClick={() => handleRemoveJobEntry(entry.id)} className="absolute top-2 right-2 p-1 text-red-400 hover:text-red-300 rounded bg-white/5 hover:bg-red-900/30"><Trash2 className="w-3 h-3" /></button>
                      <div className="grid grid-cols-2 gap-2 mb-2">
                        <input type="text" placeholder="Job Title (e.g. NYSC Analyst)" value={entry.title} onChange={e => handleJobEntryChange(entry.id, "title", e.target.value)} className="px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-white text-xs focus:outline-none focus:border-amber-500" />
                        <input type="text" placeholder="Company (e.g. Access Bank)" value={entry.company} onChange={e => handleJobEntryChange(entry.id, "company", e.target.value)} className="px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-white text-xs focus:outline-none focus:border-amber-500" />
                      </div>
                      <div className="grid grid-cols-4 gap-1 mb-2">
                        <input type="text" placeholder="Entry Month (e.g. Aug)" value={entry.entryMonth} onChange={e => handleJobEntryChange(entry.id, "entryMonth", e.target.value)} className="px-2 py-1 rounded-lg bg-black/40 border border-white/10 text-white text-[10px] focus:outline-none focus:border-amber-500" />
                        <input type="text" placeholder="Entry Year (e.g. 2023)" value={entry.entryYear} onChange={e => handleJobEntryChange(entry.id, "entryYear", e.target.value)} className="px-2 py-1 rounded-lg bg-black/40 border border-white/10 text-white text-[10px] focus:outline-none focus:border-amber-500" />
                        <input type="text" placeholder="Exit Month (e.g. Jul)" value={entry.exitMonth} onChange={e => handleJobEntryChange(entry.id, "exitMonth", e.target.value)} className="px-2 py-1 rounded-lg bg-black/40 border border-white/10 text-white text-[10px] focus:outline-none focus:border-amber-500" />
                        <input type="text" placeholder="Exit Year (e.g. 2024)" value={entry.exitYear} onChange={e => handleJobEntryChange(entry.id, "exitYear", e.target.value)} className="px-2 py-1 rounded-lg bg-black/40 border border-white/10 text-white text-[10px] focus:outline-none focus:border-amber-500" />
                      </div>
                      <div className="space-y-1.5">
                        {entry.descriptions.map((desc, idx) => (
                          <textarea key={idx} rows={1} value={desc} onChange={e => {
                            const newDescriptions = [...entry.descriptions];
                            newDescriptions[idx] = e.target.value;
                            handleJobEntryChange(entry.id, "descriptions", newDescriptions);
                          }} className="w-full px-2.5 py-1 rounded-lg bg-black/40 border border-white/10 text-white text-[11px] focus:outline-none focus:border-amber-500 resize-none" placeholder="Achievement with metric (e.g. reduced errors by 30%)" />
                        ))}
                      </div>
                      <button type="button" onClick={() => handleSuggestDescriptions(entry.id)} className="mt-2 text-[10px] font-semibold text-amber-400 hover:text-amber-300 flex items-center gap-1 px-2 py-0.5 rounded bg-amber-900/30 border border-amber-800 hover:border-amber-500 transition-all">
                        <ListPlus className="w-3 h-3" /> Suggest Job Description Bullet Points
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Education — Structured Fields */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">Education (Fillable — Institution, Course, Qualification, Graduation)</label>
                <div className="space-y-2">
                  {educationFields.map((ed, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-white/[0.04] border border-white/10 space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <input type="text" value={ed.institution} onChange={e => setEducationFields(prev => prev.map((item, i) => i === idx ? { ...item, institution: e.target.value } : item))} placeholder="Institution (e.g. UNILAG)" className="px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-white text-xs focus:outline-none focus:border-amber-500" />
                        <input type="text" value={ed.course} onChange={e => setEducationFields(prev => prev.map((item, i) => i === idx ? { ...item, course: e.target.value } : item))} placeholder="Course (e.g. B.Sc. Economics)" className="px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-white text-xs focus:outline-none focus:border-amber-500" />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input type="text" value={ed.qualification} onChange={e => setEducationFields(prev => prev.map((item, i) => i === idx ? { ...item, qualification: e.target.value } : item))} placeholder="Qualification (e.g. First Class, 2:1)" className="px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-white text-xs focus:outline-none focus:border-amber-500" />
                        <div className="flex gap-1">
                          <input type="text" value={ed.graduationMonth} onChange={e => setEducationFields(prev => prev.map((item, i) => i === idx ? { ...item, graduationMonth: e.target.value } : item))} placeholder="Month (e.g. June)" className="w-1/2 px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-white text-xs focus:outline-none focus:border-amber-500" />
                          <input type="text" value={ed.graduationYear} onChange={e => setEducationFields(prev => prev.map((item, i) => i === idx ? { ...item, graduationYear: e.target.value } : item))} placeholder="Year (e.g. 2023)" className="w-1/2 px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-white text-xs focus:outline-none focus:border-amber-500" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Certifications — Structured Fields */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">Certifications (Fillable — Issuing Org, Course Name, Issue Date)</label>
                <div className="space-y-2">
                  {certificationFields.map((cert, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-white/[0.04] border border-white/10 space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <input type="text" value={cert.issuingOrg} onChange={e => setCertificationFields(prev => prev.map((item, i) => i === idx ? { ...item, issuingOrg: e.target.value } : item))} placeholder="Issuing Organization (e.g. NYSC)" className="px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-white text-xs focus:outline-none focus:border-amber-500" />
                        <input type="text" value={cert.courseName} onChange={e => setCertificationFields(prev => prev.map((item, i) => i === idx ? { ...item, courseName: e.target.value } : item))} placeholder="Course Name (e.g. Discharge Certificate)" className="px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-white text-xs focus:outline-none focus:border-amber-500" />
                      </div>
                      <div className="flex gap-1">
                        <input type="text" value={cert.issueMonth} onChange={e => setCertificationFields(prev => prev.map((item, i) => i === idx ? { ...item, issueMonth: e.target.value } : item))} placeholder="Month (e.g. March)" className="w-1/2 px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-white text-xs focus:outline-none focus:border-amber-500" />
                        <input type="text" value={cert.issueYear} onChange={e => setCertificationFields(prev => prev.map((item, i) => i === idx ? { ...item, issueYear: e.target.value } : item))} placeholder="Year (e.g. 2024)" className="w-1/2 px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-white text-xs focus:outline-none focus:border-amber-500" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                {(documentType === "personal_statement" || documentType === "statement_of_purpose") && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Program / Degree</label>
                      <input type="text" value={programOrDegree} onChange={e => setProgramOrDegree(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500" placeholder="e.g. MSc Global Health" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">University</label>
                      <input type="text" value={university} onChange={e => setUniversity(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500" placeholder="e.g. University of Leeds" />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-slate-300 mb-1">Career goals (optional)</label>
                      <textarea rows={2} value={careerGoals} onChange={e => setCareerGoals(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500 resize-none" placeholder="What you want to do after this programme or application" />
                    </div>
                  </div>
                )}
                <label className="block text-xs font-medium text-slate-300 mb-1">Key Skills (Comma Separated)</label>
                <input type="text" value={skills} onChange={e => setSkills(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500" placeholder="Data Analysis, SQL, Agile, Stakeholder Management" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Background / Profile Summary</label>
                <textarea rows={3} value={details} onChange={e => setDetails(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500 resize-none" placeholder="Short profile summary about your background, NYSC, achievements..." />
              </div>

              <button onClick={handleGenerateWithForm} disabled={isGenerating} className="w-full py-3.5 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-amber-600 via-amber-500 to-amber-500 shadow-xl shadow-amber-500/30 hover:shadow-amber-500/50 hover:brightness-110 active:scale-[0.99] transition-all flex items-center justify-center gap-2 border border-amber-400/40 disabled:opacity-70">
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-amber-200" />
                    <span>
                      {generationStep === 1 && "Analyzing Nigerian & Global Job Criteria..."}
                      {generationStep === 2 && "Synthesizing ATS Action Verbs & Metrics..."}
                      {generationStep === 3 && "Running Taleo/Workday Parser Checks..."}
                      {generationStep >= 4 && "Formatting PDF & MS Word Layout..."}
                    </span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-amber-200" />
                    <span>
                      {documentType === "cover_letter"
                        ? "Generate Cover Letter"
                        : documentType === "personal_statement"
                          ? "Generate Personal Statement"
                          : documentType === "statement_of_purpose"
                            ? "Generate Statement of Purpose"
                            : "Generate CV (Job Exp → Education → Certifications, No References)"}
                    </span>
                  </>
                )}
              </button>
              {generateError ? <p className="text-sm text-amber-300">{generateError}</p> : null}
            </div>

            {/* Right: Preview */}
            <div className={`${surface === "finalise" ? "lg:col-span-12" : "lg:col-span-7"} space-y-4`}>
              <div className="glass-panel rounded-2xl p-4 border border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="relative w-12 h-12 flex items-center justify-center rounded-xl bg-amber-500/20 border border-amber-400/30">
                    <span className="text-base font-black text-amber-300">{atsScore}%</span>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white flex items-center gap-1.5">ATS Readiness Score <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/30 text-amber-800">EXCELLENT</span></div>
                    <div className="text-[11px] text-slate-400">Form Filled • Level: {CAREER_LEVEL_LABELS[experienceLevel] || "Entry level"}</div>
                  </div>
                </div>
                {documentType === "cv" && (
                <div className="flex flex-wrap items-center gap-1.5 bg-black/40 p-1.5 rounded-xl border border-white/10">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500 px-1">CV Format:</span>
                  {CV_TEMPLATES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setCvTemplate(t.id)}
                      title={`${t.name} — ${t.description}`}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1.5 transition-all border ${
                        cvTemplate === t.id
                          ? "bg-amber-600 text-white border-amber-400 shadow-md shadow-amber-600/30"
                          : "text-slate-400 hover:text-white bg-white/5 border-white/10 hover:border-amber-500/40"
                      }`}
                    >
                      <TemplateGlyph id={t.id} active={cvTemplate === t.id} />
                      <span>{t.name}</span>
                      {t.twoColumn && (
                        <span className={`text-[8px] px-1 py-px rounded ${cvTemplate === t.id ? "bg-white/20 text-amber-50" : "bg-white/10 text-slate-400"}`}>
                          2-COL
                        </span>
                      )}
                    </button>
                  ))}
                </div>
                )}
                {isLetterDocument && (
                <div className="flex flex-wrap items-center gap-1.5 bg-black/40 p-1.5 rounded-xl border border-white/10">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500 px-1">
                    {documentType === "cover_letter" ? "Cover Letter Format:" : documentType === "statement_of_purpose" ? "Statement of Purpose Format:" : "Personal Statement Format:"}
                  </span>
                  {LETTER_TEMPLATES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => chooseLetterTemplate(t.id)}
                      title={`${t.name} — ${t.description}`}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1.5 transition-all border ${
                        activeLetterTemplate === t.id
                          ? "bg-amber-600 text-white border-amber-400 shadow-md shadow-amber-600/30"
                          : "text-slate-400 hover:text-white bg-white/5 border-white/10 hover:border-amber-500/40"
                      }`}
                    >
                      <TemplateGlyph id={t.id} active={activeLetterTemplate === t.id} />
                      <span>{t.name}</span>
                    </button>
                  ))}
                </div>
                )}
                <div className="flex items-center gap-2">
                  <button onClick={handleCopy} className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition-colors">
                    {isCopied ? <Check className="w-3.5 h-3.5 text-amber-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{isCopied ? "Copied" : "Copy"}</span>
                  </button>
                </div>
              </div>

              <div className="document-preview rounded-2xl bg-white text-slate-900 border border-white/20 shadow-2xl relative min-h-[520px] max-h-[720px] overflow-y-auto">
                <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 sm:px-7 pt-3.5 pb-2.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                      <Edit3 className="w-3.5 h-3.5 text-amber-600" />
                      <span>
                        {documentType === "cv"
                          ? viewMode === "layout"
                            ? `Live Preview • ${CV_TEMPLATES.find((t) => t.id === cvTemplate)?.name}`
                            : "Raw Text Editor — edit freely, then switch back to Layout"
                          : viewMode === "layout"
                            ? `Live Preview • ${LETTER_TEMPLATES.find((t) => t.id === activeLetterTemplate)?.name}`
                            : "Raw Text Editor — edit freely, then switch back to Layout"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setViewMode(viewMode === "layout" ? "raw" : "layout")}
                        className="text-[11px] font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-md border border-amber-200 hover:bg-amber-100 flex items-center gap-1.5 transition-colors"
                      >
                        {viewMode === "layout" ? (
                          <>
                            <Edit3 className="w-3 h-3" />
                            <span>Edit Raw Text</span>
                          </>
                        ) : (
                          <>
                            <Eye className="w-3 h-3" />
                            <span>View Layout</span>
                          </>
                        )}
                      </button>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                        {documentType === "cv" ? "CV • NO REFERENCES" : documentTypeLabel}
                      </span>
                    </div>
                  </div>
                </div>

                {documentType === "cv" && viewMode === "layout" ? (
                  <CvPreview data={buildCvData()} template={cvTemplate} />
                ) : isLetterDocument && viewMode === "layout" ? (
                  <LetterPreview data={buildLetterData()} template={activeLetterTemplate} />
                ) : (
                  <div className="p-5 sm:p-7">
                    <textarea
                      value={outputContent}
                      onChange={e => setOutputContent(e.target.value)}
                      rows={20}
                      className="w-full bg-transparent font-sans text-xs sm:text-sm leading-relaxed text-slate-800 focus:outline-none resize-none selection:bg-amber-100"
                    />
                  </div>
                )}
              </div>

              <div className="p-4 sm:p-5 rounded-2xl glass-panel-elevated border border-amber-500/30 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex flex-col">
                  <span className="text-xs font-bold uppercase tracking-wide text-amber-400 flex items-center gap-1.5"><FileCheck className="w-4 h-4" /> Ready for Recruiters & Visa Boards</span>
                  {isPaid ? (
                    <span className="text-xs text-slate-300 flex items-center gap-1">
                      <Unlock className="w-3 h-3 text-amber-400" />
                      <span>Downloads unlocked — 6 formats in PDF & MS Word.</span>
                    </span>
                  ) : (
                    <span className="text-xs text-amber-300 flex items-center gap-1">
                      <Lock className="w-3 h-3" />
                      <span>Locked — complete a subscription to download PDF & Word.</span>
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2.5 w-full sm:w-auto">
                  <button
                    onClick={() => requestDownload("pdf")}
                    disabled={downloading === "pdf"}
                    className="flex-1 sm:flex-none px-4 py-3 rounded-xl font-bold text-xs sm:text-sm text-white bg-gradient-to-r from-amber-600 to-amber-600 hover:from-amber-500 hover:to-amber-500 shadow-lg shadow-amber-600/30 active:scale-95 transition-all flex items-center justify-center gap-2 border border-amber-400/30 disabled:opacity-60"
                  >
                    {downloading === "pdf" ? <RefreshCw className="w-4 h-4 animate-spin text-amber-100" /> : isPaid ? <Download className="w-4 h-4 text-amber-200" /> : <Lock className="w-4 h-4 text-amber-200" />}
                    <span>{downloading === "pdf" ? "Preparing..." : "Download PDF"}</span>
                  </button>
                  <button
                    onClick={() => requestDownload("docx")}
                    disabled={downloading === "docx"}
                    className="flex-1 sm:flex-none px-4 py-3 rounded-xl font-bold text-xs sm:text-sm text-white bg-blue-700 hover:bg-blue-600 active:scale-95 transition-all shadow-lg shadow-blue-700/30 flex items-center justify-center gap-2 border border-blue-400/30 disabled:opacity-60"
                  >
                    {downloading === "docx" ? <RefreshCw className="w-4 h-4 animate-spin text-blue-100" /> : isPaid ? <FileSpreadsheet className="w-4 h-4 text-blue-200" /> : <Lock className="w-4 h-4 text-blue-200" />}
                    <span>{downloading === "docx" ? "Preparing..." : "Download MS Word (.docx)"}</span>
                  </button>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/5 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1">ATS Keywords Detected:</span>
                {keywords.map((kw, i) => (
                  <span key={i} className="text-xs font-semibold px-2.5 py-1 rounded-md bg-amber-500/10 text-amber-300 border border-amber-500/20">✓ {kw}</span>
                ))}
              </div>
            </div>
          </div>
        )}
        </>
        )}
      </div>

      {/* Payment Modal — download unlock */}
      {paymentModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 pt-20 bg-black/85 backdrop-blur-md">
          <div className="w-full max-w-md glass-panel-elevated rounded-2xl p-6 sm:p-8 border border-amber-500/40 relative shadow-2xl max-h-[92vh] overflow-y-auto">
            <button
              onClick={() => setPaymentModalOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-lg bg-white/5"
              aria-label="Close"
            >
              <XCircle className="w-5 h-5" />
            </button>

            <div className="text-center mb-5">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mx-auto text-amber-400">
                <Lock className="w-7 h-7" />
              </div>
              <h3 className="text-xl font-black text-white mt-3">Your Download Is Locked</h3>
              <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                {documentType === "statement_of_purpose"
                  ? "Generating and downloading this Student Visa Statement of Purpose needs a ₦10,000 pass for 7 days. A Weekly or Monthly pass does not unlock it."
                  : "Your document is ready and looks great. Complete a subscription payment to instantly unlock PDF and MS Word downloads."}
              </p>
            </div>

            {documentType === "statement_of_purpose" ? (
              <div className="mb-4 rounded-xl border border-amber-400/60 bg-amber-500/15 p-4">
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">Student Visa Statement of Purpose</div>
                <div className="text-lg font-extrabold text-white mt-1">₦10,000</div>
                <div className="text-[10px] text-slate-400">7 days of access</div>
              </div>
            ) : (
            <div className="grid grid-cols-2 gap-3 mb-4">
              <button
                type="button"
                onClick={() => setPayPlan("weekly")}
                className={`p-3.5 rounded-xl text-left border transition-all ${
                  payPlan === "weekly"
                    ? "bg-amber-500/15 border-amber-400/60 shadow-lg"
                    : "bg-white/[0.04] border-white/10 hover:border-amber-500/30"
                }`}
              >
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Weekly Pass</div>
                <div className="text-lg font-extrabold text-white mt-1">₦5,000</div>
                <div className="text-[10px] text-slate-400">7 days of unlimited downloads</div>
              </button>
              <button
                type="button"
                onClick={() => setPayPlan("monthly")}
                className={`p-3.5 rounded-xl text-left border transition-all relative ${
                  payPlan === "monthly"
                    ? "bg-amber-500/15 border-amber-400/60 shadow-lg"
                    : "bg-white/[0.04] border-white/10 hover:border-amber-500/30"
                }`}
              >
                <span className="absolute -top-2 right-2 text-[8px] font-black uppercase tracking-wider bg-amber-500 text-white px-1.5 py-0.5 rounded">
                  Best Value
                </span>
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">Monthly Pro</div>
                <div className="text-lg font-extrabold text-white mt-1">₦20,000</div>
                <div className="text-[10px] text-slate-400">30 days of unlimited downloads</div>
              </button>
            </div>
            )}

            {/* Step 1: Pay via Paystack */}
            <div className="mb-3">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                Email for the Paystack receipt
              </label>
              <input
                type="email"
                value={payEmail}
                onChange={(e) => setPayEmail(e.target.value)}
                placeholder="Email used on the Paystack page"
                className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500"
              />
            </div>

            <button
              type="button"
              onClick={startPaystackCheckout}
              disabled={startingCheckout}
              className="w-full py-3.5 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-amber-600 via-amber-500 to-amber-500 shadow-xl shadow-amber-500/30 hover:brightness-110 active:scale-[0.99] transition-all flex items-center justify-center gap-2 border border-amber-300/40 disabled:opacity-60"
            >
              {startingCheckout ? <RefreshCw className="w-4 h-4 animate-spin text-amber-200" /> : <ExternalLink className="w-4 h-4 text-amber-200" />}
              <span>
                {startingCheckout
                  ? "Opening Paystack..."
                  : documentType === "statement_of_purpose"
                    ? "Pay ₦10,000 for 7 days"
                    : `Pay ${payPlan === "monthly" ? "₦20,000" : "₦5,000"} with Paystack`}
              </span>
            </button>

            <div className="mt-4 space-y-2.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Already paid? Confirm with the email or Paystack reference
              </label>
              <input
                type="text"
                value={payReference}
                onChange={(e) => setPayReference(e.target.value)}
                placeholder="Paystack transaction reference (from receipt)"
                className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500"
              />
            </div>

            {paymentError && (
              <div className="mt-3 p-2.5 rounded-lg bg-red-900/40 border border-red-500/40 text-red-300 text-xs">
                {paymentError}
              </div>
            )}

            <button
              type="button"
              onClick={confirmPaid}
              disabled={verifyingPayment || (!payEmail.trim() && !payReference.trim())}
              className="w-full mt-2.5 py-3.5 rounded-xl font-bold text-sm text-amber-300 bg-amber-500/15 border border-amber-500/40 hover:bg-amber-500/25 active:scale-[0.99] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {verifyingPayment ? <RefreshCw className="w-4 h-4 animate-spin text-amber-400" /> : <BadgeCheck className="w-4 h-4 text-amber-400" />}
              <span>{verifyingPayment ? "Checking Paystack..." : "Verify payment & start download"}</span>
            </button>

            <p className="text-[10px] text-slate-400 text-center mt-3 leading-relaxed">
              Payments are processed securely by <strong className="text-slate-300">Paystack</strong> (card, transfer, USSD).
              After Paystack confirms payment you return here and the {pendingDownload === "docx" ? "MS Word (.docx)" : "PDF"} download starts automatically.
              If you already paid in another tab, use the email from checkout or the reference on your Paystack receipt.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
