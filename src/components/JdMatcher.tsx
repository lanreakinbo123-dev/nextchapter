"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { JD_MATCHER_REGEN_POLICY } from "@/lib/jd-matcher-copy";

type MatchReport = {
  score: number;
  matchingSkills: string[];
  matchingQualifications: string[];
  missingKeywords: string[];
  missingExperience: string[];
  recommendations: string[];
  disclaimer: string;
  regenerationPolicy: string;
};

type HistoryItem = {
  reference: string;
  status: string;
  amountNaira: number;
  paidAt: string | null;
  analysisCount: number;
};

export default function JdMatcher() {
  const [file, setFile] = useState<File | null>(null);
  const [jobDescription, setJobDescription] = useState("");
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [needsAuth, setNeedsAuth] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reference, setReference] = useState("");
  const [report, setReport] = useState<MatchReport | null>(null);
  const [regenNote, setRegenNote] = useState("");
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [receipt, setReceipt] = useState<{ reference: string; amountNaira: number; paidAt: string | null } | null>(null);

  const priceLabel = useMemo(() => "₦2,000", []);

  const refreshAccount = async () => {
    const res = await fetch("/api/auth/me", { credentials: "include" });
    const data = await res.json();
    setAccountEmail(data.loggedIn ? data.email : null);
    return data.loggedIn ? String(data.email) : null;
  };

  const refreshHistory = async () => {
    const res = await fetch("/api/jd-matcher/reports", { credentials: "include" });
    if (!res.ok) return;
    const data = await res.json();
    setHistory(Array.isArray(data.orders) ? data.orders : []);
  };

  const applyVerifyResult = (data: {
    report?: MatchReport;
    reference?: string;
    regeneration?: { remaining?: number; reason?: string };
    receipt?: { reference: string; amountNaira: number; paidAt: string | null };
    recovery?: string;
    error?: string;
  }) => {
    if (data.report) setReport(data.report);
    if (data.reference) setReference(data.reference);
    if (data.receipt) setReceipt(data.receipt);
    if (data.recovery) setError(data.recovery);
    if (data.regeneration) {
      setRegenNote(
        data.regeneration.reason ||
          `Regenerations remaining on this payment: ${Math.max(0, (data.regeneration.remaining || 1) - 1)}`
      );
    }
  };

  useEffect(() => {
    void (async () => {
      const email = await refreshAccount();
      if (email) await refreshHistory();
      const params = new URLSearchParams(window.location.search);
      const returned = params.get("reference") || params.get("trxref") || "";
      if (!returned) return;
      setBusy(true);
      try {
        const res = await fetch("/api/jd-matcher/verify", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reference: returned }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Payment could not be confirmed.");
        applyVerifyResult(data);
        window.history.replaceState({}, "", "/job-description-cv-matcher");
        await refreshHistory();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Payment could not be confirmed.");
      } finally {
        setBusy(false);
      }
    })();
  }, []);

  const startCheckout = async () => {
    if (!file) {
      setError("Upload your existing CV as a PDF or Word file.");
      return;
    }
    if (jobDescription.trim().length < 40) {
      setError("Paste the job description. It is the only job input needed.");
      return;
    }
    const email = accountEmail || (await refreshAccount());
    if (!email) {
      setNeedsAuth(true);
      setError("Log in or create an account before payment.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("jobDescription", jobDescription.trim());
      const res = await fetch("/api/jd-matcher/checkout", { method: "POST", body: form, credentials: "include" });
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

  const submitAuth = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch(authMode === "register" ? "/api/auth/register" : "/api/auth/login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: authEmail, password: authPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not log in.");
      setAccountEmail(data.email);
      setNeedsAuth(false);
      await refreshHistory();
      await startCheckout();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not log in.");
      setBusy(false);
    }
  };

  const regenerate = async () => {
    if (!reference) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/jd-matcher/verify", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference, regenerate: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not regenerate this analysis.");
      applyVerifyResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not regenerate this analysis.");
    } finally {
      setBusy(false);
    }
  };

  const download = async (format: "pdf" | "docx") => {
    if (!reference) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/jd-matcher/export", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference, format }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Could not download the report.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = format === "docx" ? "jd-cv-matching-report.docx" : "jd-cv-matching-report.pdf";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not download the report.");
    } finally {
      setBusy(false);
    }
  };

  const openHistory = async (item: HistoryItem) => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/jd-matcher/reports?reference=${encodeURIComponent(item.reference)}`, { credentials: "include" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not open that report.");
      setReference(item.reference);
      setReceipt({ reference: item.reference, amountNaira: item.amountNaira, paidAt: item.paidAt });
      if (data.report) setReport(data.report);
      else if (item.status === "paid") {
        const verify = await fetch("/api/jd-matcher/verify", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reference: item.reference }),
        });
        const verified = await verify.json();
        if (!verify.ok) throw new Error(verified.error || "Could not recover that analysis.");
        applyVerifyResult(verified);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open that report.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="glass-panel rounded-2xl p-6 border border-white/10 space-y-4">
        <p className="text-sm text-slate-300">
          Price: <strong className="text-white">{priceLabel} per analysis</strong>. {JD_MATCHER_REGEN_POLICY}
        </p>
        <p className="text-xs text-slate-400">You must be logged in before paying. The score is an estimate, not a hiring guarantee.</p>
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">Upload your CV</label>
          <input
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={(event) => setFile(event.target.files?.[0] || null)}
            className="block w-full text-sm text-slate-300"
          />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">Job description</label>
          <textarea
            rows={8}
            value={jobDescription}
            onChange={(event) => setJobDescription(event.target.value)}
            placeholder="Paste the job description here"
            className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500"
          />
        </div>
        {error && <p className="text-sm text-red-300">{error}</p>}
        <button
          type="button"
          onClick={() => void startCheckout()}
          disabled={busy}
          className="w-full py-3 rounded-xl font-bold text-sm text-white bg-amber-600 hover:bg-amber-500 disabled:opacity-60"
        >
          {busy ? "Please wait..." : `Pay ${priceLabel} and analyse`}
        </button>
      </div>

      {needsAuth && (
        <form onSubmit={(event) => void submitAuth(event)} className="glass-panel rounded-2xl p-6 border border-amber-500/30 space-y-3">
          <h2 className="text-lg font-bold text-white">Log in before payment</h2>
          <p className="text-sm text-slate-300">Your CV and job description stay on this page. After login, checkout continues.</p>
          <input type="email" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} placeholder="Email" className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm" />
          <input type="password" value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} placeholder="Password, 8+ characters" className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm" />
          <button type="submit" disabled={busy} className="w-full py-3 rounded-xl font-bold text-sm text-white bg-amber-600 hover:bg-amber-500 disabled:opacity-60">
            {authMode === "register" ? "Create account and continue" : "Log in and continue"}
          </button>
          <button type="button" onClick={() => setAuthMode(authMode === "login" ? "register" : "login")} className="text-xs text-amber-400">
            {authMode === "login" ? "Need an account? Register" : "Already have an account? Log in"}
          </button>
        </form>
      )}

      {report && (
        <div className="space-y-5">
          <div className="glass-panel-elevated rounded-2xl p-6 border border-amber-500/30">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-400">Estimated compatibility score</p>
            <p className="mt-2 text-5xl font-black text-white">{report.score}<span className="text-2xl text-slate-400">/100</span></p>
            <p className="mt-3 text-sm text-slate-300">{report.disclaimer}</p>
            {receipt && (
              <p className="mt-2 text-xs text-slate-400">
                Receipt {receipt.reference} · ₦{receipt.amountNaira.toLocaleString("en-NG")}
                {receipt.paidAt ? ` · ${new Date(receipt.paidAt).toLocaleString()}` : ""}
              </p>
            )}
          </div>
          <ReportList title="Matching skills" items={report.matchingSkills} />
          <ReportList title="Matching qualifications" items={report.matchingQualifications} />
          <ReportList title="Missing keywords" items={report.missingKeywords} />
          <ReportList title="Missing experience" items={report.missingExperience} />
          <ReportList title="CV improvement recommendations" items={report.recommendations} />
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => void download("pdf")} className="px-4 py-2.5 rounded-xl font-bold text-sm bg-white/10 text-white">Download PDF</button>
            <button type="button" onClick={() => void download("docx")} className="px-4 py-2.5 rounded-xl font-bold text-sm bg-white/10 text-white">Download Word</button>
            <button type="button" onClick={() => void regenerate()} className="px-4 py-2.5 rounded-xl font-bold text-sm bg-white/10 text-white">Regenerate analysis</button>
          </div>
          {regenNote && <p className="text-xs text-slate-400">{regenNote}</p>}
          <div className="rounded-2xl p-6 border border-amber-500/40 bg-amber-950/30">
            <p className="text-base text-white leading-relaxed">Use the CV Builder to create a CV tailored to this vacancy, using only your real experience.</p>
            <Link href="/build/cv" className="mt-4 inline-flex items-center justify-center px-5 py-3 rounded-xl font-black text-sm text-white bg-amber-600 hover:bg-amber-500">
              CREATE A TAILORED CV
            </Link>
          </div>
        </div>
      )}

      {accountEmail && (
        <div className="glass-panel rounded-2xl p-6 border border-white/10">
          <h2 className="text-lg font-bold text-white">Your matcher purchases</h2>
          <p className="mt-1 text-xs text-slate-400">Signed in as {accountEmail}. Receipts and reports stay on this account.</p>
          {history.length === 0 ? (
            <p className="mt-3 text-sm text-slate-300">No matcher purchases yet.</p>
          ) : (
            <div className="mt-3 space-y-2">
              {history.map((item) => (
                <button
                  key={item.reference}
                  type="button"
                  onClick={() => void openHistory(item)}
                  className="w-full text-left p-3 rounded-xl border border-white/10 bg-white/[0.03] hover:border-amber-500/40"
                >
                  <div className="text-sm font-bold text-white">{item.reference}</div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    {item.status} · ₦{item.amountNaira.toLocaleString("en-NG")} · analyses {item.analysisCount}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ReportList({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="glass-panel rounded-2xl p-6 border border-white/10">
      <h2 className="text-lg font-bold text-white">{title}</h2>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-slate-400">None flagged.</p>
      ) : (
        <ul className="mt-3 space-y-2 list-disc pl-5">
          {items.map((item) => (
            <li key={item} className="text-sm text-slate-300">{item}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
