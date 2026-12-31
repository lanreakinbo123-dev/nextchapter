"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AuthPanel, { clearAuthResume, readAuthResume } from "@/components/AuthPanel";
import LetterPreview from "@/components/LetterPreview";
import { LETTER_TEMPLATES, type LetterTemplateId } from "@/lib/letter-templates";
import { SUPPORTING_STATEMENT_PASS_COPY } from "@/lib/supporting-statement-copy";

type Access = {
  active: boolean;
  paidAt: string | null;
  expiresAt: string | null;
  reference: string | null;
  amountNaira: number | null;
};

type SavedStatement = {
  id: number;
  title: string;
  jobTitle: string;
  content: string;
  template: string | null;
};

export default function SupportingStatementGenerator() {
  const [fullName, setFullName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [organisation, setOrganisation] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [personSpecification, setPersonSpecification] = useState("");
  const [experience, setExperience] = useState("");
  const [qualifications, setQualifications] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [template, setTemplate] = useState<LetterTemplateId>("clean");
  const [content, setContent] = useState("");
  const [statementId, setStatementId] = useState<number | null>(null);
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [access, setAccess] = useState<Access | null>(null);
  const [saved, setSaved] = useState<SavedStatement[]>([]);
  const [draftReady, setDraftReady] = useState(false);

  useEffect(() => {
    if (!draftReady) return;
    try {
      localStorage.setItem(
        "nextchapter_supporting_draft",
        JSON.stringify({ fullName, jobTitle, organisation, jobDescription, personSpecification, experience, qualifications })
      );
    } catch {
      /* storage unavailable */
    }
  }, [draftReady, fullName, jobTitle, organisation, jobDescription, personSpecification, experience, qualifications]);

  const refreshAccount = async () => {
    const res = await fetch("/api/auth/me", { credentials: "include" });
    const data = await res.json();
    setAccountEmail(data.loggedIn ? data.email : null);
    return data.loggedIn ? String(data.email) : null;
  };

  const refreshDashboard = async () => {
    const res = await fetch("/api/supporting-statement/statements", { credentials: "include" });
    if (!res.ok) return;
    const data = await res.json();
    setAccess(data.access || null);
    setSaved(Array.isArray(data.statements) ? data.statements : []);
  };

  useEffect(() => {
    void (async () => {
      try {
        const raw = localStorage.getItem("nextchapter_supporting_draft");
        if (raw) {
          const savedDraft = JSON.parse(raw) as Record<string, string>;
          if (savedDraft.fullName) setFullName(savedDraft.fullName);
          if (savedDraft.jobTitle) setJobTitle(savedDraft.jobTitle);
          if (savedDraft.organisation) setOrganisation(savedDraft.organisation);
          if (savedDraft.jobDescription) setJobDescription(savedDraft.jobDescription);
          if (savedDraft.personSpecification) setPersonSpecification(savedDraft.personSpecification);
          if (savedDraft.experience) setExperience(savedDraft.experience);
          if (savedDraft.qualifications) setQualifications(savedDraft.qualifications);
        }
      } catch {
        /* storage unavailable */
      }
      const email = await refreshAccount();
      if (email) await refreshDashboard();
      setDraftReady(true);
      const resume = readAuthResume();
      if (email && resume?.path === "/supporting-statement-generator" && resume.action === "checkout") {
        clearAuthResume();
        setNeedsAuth(false);
        setBusy(true);
        try {
          const checkout = await fetch("/api/supporting-statement/checkout", { method: "POST", credentials: "include" });
          const checkoutData = await checkout.json();
          if (checkout.ok && checkoutData.authorizationUrl) {
            window.location.href = checkoutData.authorizationUrl;
            return;
          }
          setError(checkoutData.error || "Checkout could not be started.");
        } catch {
          setError("Checkout could not be started.");
        } finally {
          setBusy(false);
        }
      }
      const params = new URLSearchParams(window.location.search);
      const returned = params.get("reference") || params.get("trxref") || "";
      const openId = Number(params.get("id") || 0);
      if (returned) {
        setBusy(true);
        try {
          const res = await fetch("/api/supporting-statement/verify", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ reference: returned }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Payment could not be confirmed.");
          window.history.replaceState({}, "", "/supporting-statement-generator");
          await refreshDashboard();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Payment could not be confirmed.");
        } finally {
          setBusy(false);
        }
      } else if (openId && email) {
        const res = await fetch(`/api/supporting-statement/statements?id=${openId}`, { credentials: "include" });
        const data = await res.json();
        if (res.ok && data.statement) {
          setStatementId(data.statement.id);
          setContent(data.statement.content);
          setJobTitle(data.statement.jobTitle);
        }
      }
    })();
  }, []);

  const startCheckout = async () => {
    const email = accountEmail || (await refreshAccount());
    if (!email) {
      setNeedsAuth(true);
      setError("Log in or create an account before payment.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/supporting-statement/checkout", { method: "POST", credentials: "include" });
      const data = await res.json();
      if (res.status === 401) {
        setNeedsAuth(true);
        throw new Error(data.error || "Log in before payment.");
      }
      if (!res.ok || !data.authorizationUrl) throw new Error(data.error || "Checkout could not be started.");
      window.location.href = data.authorizationUrl;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout could not be started.");
      setBusy(false);
    }
  };

  const generate = async () => {
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.set("fullName", fullName);
      form.set("jobTitle", jobTitle);
      form.set("organisation", organisation);
      form.set("jobDescription", jobDescription);
      form.set("personSpecification", personSpecification);
      form.set("experience", experience);
      form.set("qualifications", qualifications);
      form.set("template", template);
      if (file) form.set("file", file);
      const res = await fetch("/api/supporting-statement/generate", { method: "POST", body: form, credentials: "include" });
      const data = await res.json();
      if (res.status === 401) {
        setNeedsAuth(true);
        throw new Error(data.error || "Log in before generating.");
      }
      if (!res.ok) throw new Error(data.error || "Could not generate the supporting statement.");
      setStatementId(data.statement.id);
      setContent(data.statement.content);
      await refreshDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate the supporting statement.");
    } finally {
      setBusy(false);
    }
  };

  const saveEdits = async () => {
    if (!content.trim() || !jobTitle.trim()) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/supporting-statement/statements", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: statementId || undefined,
          title: `${fullName || "Applicant"} - Supporting Statement for ${jobTitle}`,
          jobTitle,
          organisation,
          template,
          content,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save the supporting statement.");
      setStatementId(data.statement.id);
      await refreshDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the supporting statement.");
    } finally {
      setBusy(false);
    }
  };

  const download = async (format: "pdf" | "docx") => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/supporting-statement/export", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: statementId || undefined,
          format,
          template,
          letterData: {
            fullName: fullName || "Applicant",
            address: "",
            phone: "",
            email: accountEmail || "",
            content,
            documentType: "supporting_statement",
          },
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Could not download the supporting statement.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = format === "docx" ? "supporting-statement.docx" : "supporting-statement.pdf";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not download the supporting statement.");
    } finally {
      setBusy(false);
    }
  };

  const openSaved = async (id: number) => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/supporting-statement/statements?id=${id}`, { credentials: "include" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not open that statement.");
      setStatementId(data.statement.id);
      setContent(data.statement.content);
      setJobTitle(data.statement.jobTitle);
      if (data.statement.template) setTemplate(data.statement.template);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open that statement.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="glass-panel rounded-2xl p-6 border border-white/10 space-y-4">
        <p className="text-sm text-slate-300">
          Price: <strong className="text-white">₦10,000 per week</strong>. {SUPPORTING_STATEMENT_PASS_COPY}
        </p>
        {access?.expiresAt && (
          <p className="text-xs text-amber-300">
            {access.active ? "Pass active until" : "Last pass expired"} {new Date(access.expiresAt).toLocaleString()}
            {access.reference ? ` · ${access.reference}` : ""}
          </p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Your name" className="px-3 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm" />
          <input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} placeholder="Job title" className="px-3 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm" />
          <input value={organisation} onChange={(e) => setOrganisation(e.target.value)} placeholder="Employer or organisation (optional)" className="sm:col-span-2 px-3 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm" />
        </div>
        <textarea rows={5} value={jobDescription} onChange={(e) => setJobDescription(e.target.value)} placeholder="Job description" className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm" />
        <textarea rows={4} value={personSpecification} onChange={(e) => setPersonSpecification(e.target.value)} placeholder="Person specification or essential/desirable criteria (optional if you pasted a job description)" className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm" />
        <textarea rows={5} value={experience} onChange={(e) => setExperience(e.target.value)} placeholder="Your real experience" className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm" />
        <textarea rows={3} value={qualifications} onChange={(e) => setQualifications(e.target.value)} placeholder="Qualifications (optional)" className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm" />
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">CV upload (optional)</label>
          <input type="file" accept=".pdf,.docx" onChange={(e) => setFile(e.target.files?.[0] || null)} className="block w-full text-sm text-slate-300" />
        </div>
        {error && <p className="text-sm text-red-300">{error}</p>}
        <div className="flex flex-col sm:flex-row gap-3">
          <button type="button" onClick={() => void startCheckout()} disabled={busy} className="flex-1 py-3 rounded-xl font-bold text-sm text-white bg-amber-600 hover:bg-amber-500 disabled:opacity-60">
            {busy ? "Please wait..." : "Pay ₦10,000 for 7 days"}
          </button>
          <button type="button" onClick={() => void generate()} disabled={busy} className="flex-1 py-3 rounded-xl font-bold text-sm text-white bg-white/10 disabled:opacity-60">
            Generate supporting statement
          </button>
        </div>
      </div>

      {needsAuth && (
        <div className="glass-panel rounded-2xl p-6 border border-amber-500/30">
          <AuthPanel
            title="Log in before payment"
            nextPath="/supporting-statement-generator"
            resumeAction="checkout"
            onAuthenticated={async (email) => {
              setAccountEmail(email);
              setNeedsAuth(false);
              await refreshDashboard();
              await startCheckout();
            }}
          />
        </div>
      )}

      {content && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {LETTER_TEMPLATES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTemplate(item.id)}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold border ${template === item.id ? "bg-amber-600 text-white border-amber-400" : "text-slate-400 bg-white/5 border-white/10"}`}
              >
                {item.name}
              </button>
            ))}
          </div>
          <textarea rows={12} value={content} onChange={(e) => setContent(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm" />
          <div className="bg-white rounded-2xl p-4 overflow-auto">
            <LetterPreview
              template={template}
              data={{
                fullName: fullName || "Applicant",
                address: "",
                phone: "",
                email: accountEmail || "",
                content,
                documentType: "supporting_statement",
              }}
            />
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => void saveEdits()} className="px-4 py-2.5 rounded-xl font-bold text-sm bg-white/10 text-white">Save edits</button>
            <button type="button" onClick={() => void download("pdf")} className="px-4 py-2.5 rounded-xl font-bold text-sm bg-white/10 text-white">Download PDF</button>
            <button type="button" onClick={() => void download("docx")} className="px-4 py-2.5 rounded-xl font-bold text-sm bg-white/10 text-white">Download Word</button>
          </div>
          <div className="rounded-2xl p-6 border border-amber-500/40 bg-amber-950/30">
            <p className="text-base text-white leading-relaxed">If this application also needs a CV or cover letter, continue in the builder.</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link href="/build/cv" className="inline-flex items-center justify-center px-5 py-3 rounded-xl font-black text-sm text-white bg-amber-600 hover:bg-amber-500">CREATE A CV</Link>
              <Link href="/build/cover-letter" className="inline-flex items-center justify-center px-5 py-3 rounded-xl font-black text-sm text-white bg-white/10">CREATE A COVER LETTER</Link>
            </div>
          </div>
        </div>
      )}

      {accountEmail && (
        <div className="glass-panel rounded-2xl p-6 border border-white/10">
          <h2 className="text-lg font-bold text-white">Your supporting statements</h2>
          <p className="mt-1 text-xs text-slate-400">Signed in as {accountEmail}. Saved statements stay on this account after the pass expires.</p>
          {saved.length === 0 ? (
            <p className="mt-3 text-sm text-slate-300">No saved supporting statements yet.</p>
          ) : (
            <div className="mt-3 space-y-2">
              {saved.map((item) => (
                <button key={item.id} type="button" onClick={() => void openSaved(item.id)} className="w-full text-left p-3 rounded-xl border border-white/10 bg-white/[0.03] hover:border-amber-500/40">
                  <div className="text-sm font-bold text-white">{item.title}</div>
                  <div className="text-[11px] text-slate-400 mt-1">{item.jobTitle}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
