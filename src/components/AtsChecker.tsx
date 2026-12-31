"use client";

import { useState } from "react";
import Link from "next/link";
import { ATS_PROMO_MESSAGE } from "@/lib/free-tool-copy";

type AtsResult = {
  score: number;
  rubric: Array<{ name: string; max: number; earned: number; note: string }>;
  findings: Array<{ area: string; severity: string; issue: string; recommendation: string }>;
  missingSections: string[];
  keywordsFound: string[];
  keywordsMissing: string[];
  recommendations: string[];
  aiRecommendations?: string[];
  keywordNotes?: string[];
  aiEnriched?: boolean;
  disclaimer: string;
  promoMessage: string;
};

export default function AtsChecker() {
  const [file, setFile] = useState<File | null>(null);
  const [targetRole, setTargetRole] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<AtsResult | null>(null);
  const [email, setEmail] = useState("");
  const [emailNotice, setEmailNotice] = useState("");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!file) {
      setError("Choose a PDF or Word (.docx) CV to check.");
      return;
    }
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const form = new FormData();
      form.set("file", file);
      if (targetRole.trim()) form.set("targetRole", targetRole.trim());
      const res = await fetch("/api/ats-check", { method: "POST", body: form, credentials: "include" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not check that CV.");
      setResult(data as AtsResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not check that CV.");
    } finally {
      setBusy(false);
    }
  };

  const emailReport = async () => {
    if (!result) return;
    setEmailNotice("");
    try {
      const res = await fetch("/api/ats-check/email", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          score: result.score,
          recommendations: result.recommendations,
          findings: result.findings,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not email the report.");
      setEmailNotice("Report sent. Check your inbox.");
    } catch (err) {
      setEmailNotice(err instanceof Error ? err.message : "Could not email the report.");
    }
  };

  return (
    <div className="max-w-3xl mx-auto">
      <form onSubmit={submit} className="glass-panel rounded-2xl p-6 border border-white/10 space-y-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">Upload your CV</label>
          <input
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={(event) => setFile(event.target.files?.[0] || null)}
            className="block w-full text-sm text-slate-300"
          />
          <p className="mt-2 text-[11px] text-slate-400">PDF or Word (.docx), up to 5 MB. No account or payment is required.</p>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">Target role (optional)</label>
          <input
            type="text"
            value={targetRole}
            onChange={(event) => setTargetRole(event.target.value)}
            placeholder="e.g. Graduate Trainee"
            className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500"
          />
        </div>
        {error && <p className="text-sm text-red-300">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="w-full py-3 rounded-xl font-bold text-sm text-white bg-amber-600 hover:bg-amber-500 disabled:opacity-60"
        >
          {busy ? "Checking your CV..." : "Check my CV for free"}
        </button>
      </form>

      {result && (
        <div className="mt-8 space-y-5">
          <div className="glass-panel-elevated rounded-2xl p-6 border border-amber-500/30">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-400">Estimated ATS readiness score</p>
            <p className="mt-2 text-5xl font-black text-white">{result.score}<span className="text-2xl text-slate-400">/100</span></p>
            <p className="mt-3 text-sm text-slate-300">{result.disclaimer}</p>
          </div>

          <div className="glass-panel rounded-2xl p-6 border border-white/10">
            <h2 className="text-lg font-bold text-white">Score rubric</h2>
            <div className="mt-3 space-y-2">
              {result.rubric.map((row) => (
                <div key={row.name} className="flex items-start justify-between gap-3 text-sm">
                  <div>
                    <div className="font-semibold text-white">{row.name}</div>
                    <div className="text-xs text-slate-400">{row.note}</div>
                  </div>
                  <div className="text-amber-300 font-bold">{row.earned}/{row.max}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-panel rounded-2xl p-6 border border-white/10">
            <h2 className="text-lg font-bold text-white">Findings and recommendations</h2>
            <ul className="mt-3 space-y-3">
              {result.findings.map((finding, index) => (
                <li key={index} className="text-sm text-slate-300">
                  <span className="font-semibold text-white">{finding.area}: </span>
                  {finding.issue} {finding.recommendation}
                </li>
              ))}
            </ul>
            {result.missingSections.length > 0 && (
              <p className="mt-3 text-sm text-slate-300">Missing sections: {result.missingSections.join(", ")}</p>
            )}
            {result.keywordsMissing.length > 0 && (
              <p className="mt-2 text-sm text-slate-300">Keywords to consider: {result.keywordsMissing.join(", ")}</p>
            )}
          </div>

          {result.recommendations.length > 0 && (
            <div className="glass-panel rounded-2xl p-6 border border-white/10">
              <h2 className="text-lg font-bold text-white">Recommendations</h2>
              <ul className="mt-3 space-y-2 list-disc pl-5">
                {result.recommendations.map((item) => (
                  <li key={item} className="text-sm text-slate-300">{item}</li>
                ))}
              </ul>
            </div>
          )}

          {(result.aiRecommendations?.length || result.keywordNotes?.length) ? (
            <div className="glass-panel rounded-2xl p-6 border border-amber-500/20">
              <h2 className="text-lg font-bold text-white">AI review notes</h2>
              {result.aiRecommendations && result.aiRecommendations.length > 0 && (
                <ul className="mt-3 space-y-2 list-disc pl-5">
                  {result.aiRecommendations.map((item) => (
                    <li key={item} className="text-sm text-slate-300">{item}</li>
                  ))}
                </ul>
              )}
              {result.keywordNotes && result.keywordNotes.length > 0 && (
                <ul className="mt-3 space-y-2 list-disc pl-5">
                  {result.keywordNotes.map((item) => (
                    <li key={item} className="text-sm text-slate-300">{item}</li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}

          <div className="glass-panel rounded-2xl p-6 border border-white/10 space-y-3">
            <h2 className="text-lg font-bold text-white">Email this report (optional)</h2>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@email.com"
                className="flex-1 px-3 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm"
              />
              <button type="button" onClick={() => void emailReport()} className="px-4 py-2.5 rounded-xl font-bold text-sm bg-white/10 text-white">
                Email report
              </button>
            </div>
            {emailNotice && <p className="text-xs text-slate-300">{emailNotice}</p>}
          </div>

          <div className="rounded-2xl p-6 border border-amber-500/40 bg-amber-950/30">
            <p className="text-base text-white leading-relaxed">{result.promoMessage || ATS_PROMO_MESSAGE}</p>
            <Link
              href="/build/cv"
              className="mt-4 inline-flex items-center justify-center px-5 py-3 rounded-xl font-black text-sm text-white bg-amber-600 hover:bg-amber-500"
            >
              CREATE MY PROFESSIONAL CV
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
