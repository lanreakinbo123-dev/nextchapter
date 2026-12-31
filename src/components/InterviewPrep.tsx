"use client";

import { useState } from "react";
import Link from "next/link";
type InterviewPack = {
  jobTitle: string;
  commonQuestions: Array<{ question: string; suggestedAnswer: string }>;
  technicalQuestions: Array<{ question: string; suggestedAnswer: string }>;
  behaviouralQuestions: Array<{
    question: string;
    suggestedAnswer: string;
    starExample: { situation: string; task: string; action: string; result: string };
  }>;
  interviewTips: string[];
  questionsToAsk: string[];
};

export default function InterviewPrep() {
  const [jobTitle, setJobTitle] = useState("");
  const [company, setCompany] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [experienceLevel, setExperienceLevel] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [pack, setPack] = useState<InterviewPack | null>(null);
  const [generations, setGenerations] = useState(0);

  const generate = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (!jobTitle.trim()) {
      setError("Job title is required.");
      return;
    }
    if (generations >= 5) {
      setError("You have reached the fair-use regeneration limit for this visit. Please try again later.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/interview-prep", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobTitle, company, jobDescription, experienceLevel }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not generate the interview pack.");
      setPack(data.pack as InterviewPack);
      setGenerations((count) => count + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate the interview pack.");
    } finally {
      setBusy(false);
    }
  };

  const download = async (format: "pdf" | "docx") => {
    if (!pack) return;
    const res = await fetch("/api/interview-prep/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pack, format }),
    });
    if (!res.ok) {
      setError("Could not download the preparation pack.");
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = format === "docx" ? "interview-preparation.docx" : "interview-preparation.pdf";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-3xl mx-auto">
      <form onSubmit={(event) => void generate(event)} className="glass-panel rounded-2xl p-6 border border-white/10 space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">Job title *</label>
          <input
            required
            value={jobTitle}
            onChange={(event) => setJobTitle(event.target.value)}
            placeholder="e.g. Graduate Analyst"
            className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">Company or organisation (optional)</label>
          <input
            value={company}
            onChange={(event) => setCompany(event.target.value)}
            className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">Experience level (optional)</label>
          <select
            value={experienceLevel}
            onChange={(event) => setExperienceLevel(event.target.value)}
            className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm"
          >
            <option value="">Not specified</option>
            <option value="entry">Entry level</option>
            <option value="mid">Mid-level</option>
            <option value="senior">Senior</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">Job description (optional)</label>
          <textarea
            rows={5}
            value={jobDescription}
            onChange={(event) => setJobDescription(event.target.value)}
            className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm"
          />
        </div>
        {error && <p className="text-sm text-red-300">{error}</p>}
        <button type="submit" disabled={busy} className="w-full py-3 rounded-xl font-bold text-sm text-white bg-amber-600 hover:bg-amber-500 disabled:opacity-60">
          {busy ? "Preparing questions..." : pack ? "Regenerate pack" : "Generate free interview pack"}
        </button>
        <p className="text-[11px] text-slate-400">Free to use. No account or payment is required. Regeneration is limited to fair use.</p>
      </form>

      {pack && (
        <div className="mt-8 space-y-5">
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void download("pdf")} className="px-4 py-2 rounded-xl text-sm font-bold bg-white/10 text-white">Download PDF</button>
            <button type="button" onClick={() => void download("docx")} className="px-4 py-2 rounded-xl text-sm font-bold bg-white/10 text-white">Download Word</button>
          </div>
          <section className="glass-panel rounded-2xl p-6 border border-white/10">
            <h2 className="text-lg font-bold text-white">Common questions</h2>
            {pack.commonQuestions.map((item, index) => (
              <div key={index} className="mt-3">
                <p className="font-semibold text-white">{item.question}</p>
                <p className="text-sm text-slate-300 mt-1">{item.suggestedAnswer}</p>
              </div>
            ))}
          </section>
          {pack.technicalQuestions.length > 0 && (
            <section className="glass-panel rounded-2xl p-6 border border-white/10">
              <h2 className="text-lg font-bold text-white">Role-relevant technical questions</h2>
              {pack.technicalQuestions.map((item, index) => (
                <div key={index} className="mt-3">
                  <p className="font-semibold text-white">{item.question}</p>
                  <p className="text-sm text-slate-300 mt-1">{item.suggestedAnswer}</p>
                </div>
              ))}
            </section>
          )}
          <section className="glass-panel rounded-2xl p-6 border border-white/10">
            <h2 className="text-lg font-bold text-white">Behavioural questions and STAR examples</h2>
            {pack.behaviouralQuestions.map((item, index) => (
              <div key={index} className="mt-3">
                <p className="font-semibold text-white">{item.question}</p>
                <p className="text-sm text-slate-300 mt-1">{item.suggestedAnswer}</p>
                <p className="text-xs text-slate-400 mt-1">
                  STAR: {item.starExample.situation} / {item.starExample.task} / {item.starExample.action} / {item.starExample.result}
                </p>
              </div>
            ))}
          </section>
          <section className="glass-panel rounded-2xl p-6 border border-white/10">
            <h2 className="text-lg font-bold text-white">Interview tips</h2>
            <ul className="mt-2 list-disc pl-5 text-sm text-slate-300 space-y-1">
              {pack.interviewTips.map((tip) => <li key={tip}>{tip}</li>)}
            </ul>
          </section>
          <section className="glass-panel rounded-2xl p-6 border border-white/10">
            <h2 className="text-lg font-bold text-white">Questions to ask the interviewer</h2>
            <ul className="mt-2 list-disc pl-5 text-sm text-slate-300 space-y-1">
              {pack.questionsToAsk.map((question) => <li key={question}>{question}</li>)}
            </ul>
          </section>
          <p className="text-sm text-slate-300">
            Next, create a professional CV or cover letter with Next Chapter.{" "}
            <Link href="/build/cv" className="text-amber-400 font-bold hover:text-amber-300">Open the CV Builder</Link>
          </p>
        </div>
      )}
    </div>
  );
}
