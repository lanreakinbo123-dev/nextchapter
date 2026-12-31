"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AuthPanel, { clearAuthResume, readAuthResume } from "@/components/AuthPanel";
import { LINKEDIN_OPTIMISER_PASS_COPY, LINKEDIN_OPTIMISER_PRIVACY } from "@/lib/linkedin-optimiser-copy";

type Access = {
  active: boolean;
  paidAt: string | null;
  expiresAt: string | null;
  reference: string | null;
};

type Saved = { id: number; title: string; content: string };

export default function LinkedInOptimiser() {
  const [profileText, setProfileText] = useState("");
  const [experience, setExperience] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [content, setContent] = useState("");
  const [optimisationId, setOptimisationId] = useState<number | null>(null);
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [access, setAccess] = useState<Access | null>(null);
  const [saved, setSaved] = useState<Saved[]>([]);
  const [draftReady, setDraftReady] = useState(false);

  useEffect(() => {
    if (!draftReady) return;
    try {
      localStorage.setItem("nextchapter_linkedin_draft", JSON.stringify({ profileText, experience }));
    } catch {
      /* storage unavailable */
    }
  }, [draftReady, profileText, experience]);

  const refreshAccount = async () => {
    const res = await fetch("/api/auth/me", { credentials: "include" });
    const data = await res.json();
    setAccountEmail(data.loggedIn ? data.email : null);
    return data.loggedIn ? String(data.email) : null;
  };

  const refreshDashboard = async () => {
    const res = await fetch("/api/linkedin-optimiser/optimisations", { credentials: "include" });
    if (!res.ok) return;
    const data = await res.json();
    setAccess(data.access || null);
    setSaved(Array.isArray(data.optimisations) ? data.optimisations : []);
  };

  useEffect(() => {
    void (async () => {
      try {
        const raw = localStorage.getItem("nextchapter_linkedin_draft");
        if (raw) {
          const savedDraft = JSON.parse(raw) as Record<string, string>;
          if (savedDraft.profileText) setProfileText(savedDraft.profileText);
          if (savedDraft.experience) setExperience(savedDraft.experience);
        }
      } catch {
        /* storage unavailable */
      }
      const email = await refreshAccount();
      if (email) await refreshDashboard();
      setDraftReady(true);
      const resume = readAuthResume();
      if (email && resume?.path === "/linkedin-profile-optimiser" && resume.action === "checkout") {
        clearAuthResume();
        setNeedsAuth(false);
        setBusy(true);
        try {
          const checkout = await fetch("/api/linkedin-optimiser/checkout", { method: "POST", credentials: "include" });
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
          const res = await fetch("/api/linkedin-optimiser/verify", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ reference: returned }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Payment could not be confirmed.");
          window.history.replaceState({}, "", "/linkedin-profile-optimiser");
          await refreshDashboard();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Payment could not be confirmed.");
        } finally {
          setBusy(false);
        }
      } else if (openId && email) {
        const res = await fetch(`/api/linkedin-optimiser/optimisations?id=${openId}`, { credentials: "include" });
        const data = await res.json();
        if (res.ok && data.optimisation) {
          setOptimisationId(data.optimisation.id);
          setContent(data.optimisation.content);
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
      const res = await fetch("/api/linkedin-optimiser/checkout", { method: "POST", credentials: "include" });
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
      form.set("profileText", profileText);
      form.set("experience", experience);
      if (file) form.set("file", file);
      const res = await fetch("/api/linkedin-optimiser/generate", { method: "POST", body: form, credentials: "include" });
      const data = await res.json();
      if (res.status === 401) {
        setNeedsAuth(true);
        throw new Error(data.error || "Log in before generating.");
      }
      if (!res.ok) throw new Error(data.error || "Could not generate the LinkedIn optimisation.");
      setOptimisationId(data.optimisation.id);
      setContent(data.optimisation.content);
      await refreshDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate the LinkedIn optimisation.");
    } finally {
      setBusy(false);
    }
  };

  const saveEdits = async () => {
    if (!content.trim()) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/linkedin-optimiser/optimisations", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: optimisationId || undefined, title: "LinkedIn optimisation", content }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save the LinkedIn optimisation.");
      setOptimisationId(data.optimisation.id);
      await refreshDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the LinkedIn optimisation.");
    } finally {
      setBusy(false);
    }
  };

  const download = async (format: "pdf" | "docx") => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/linkedin-optimiser/export", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: optimisationId || undefined, format, content, title: "LinkedIn Profile Optimisation" }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Could not download the LinkedIn optimisation.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = format === "docx" ? "linkedin-profile-optimisation.docx" : "linkedin-profile-optimisation.pdf";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not download the LinkedIn optimisation.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="glass-panel rounded-2xl p-6 border border-white/10 space-y-4">
        <p className="text-sm text-slate-300">
          Price: <strong className="text-white">₦5,000 per week</strong>. {LINKEDIN_OPTIMISER_PASS_COPY}
        </p>
        <p className="text-xs text-amber-300">{LINKEDIN_OPTIMISER_PRIVACY}</p>
        {access?.expiresAt && (
          <p className="text-xs text-slate-400">
            {access.active ? "Pass active until" : "Last pass expired"} {new Date(access.expiresAt).toLocaleString()}
          </p>
        )}
        <textarea rows={6} value={profileText} onChange={(e) => setProfileText(e.target.value)} placeholder="Paste LinkedIn profile text" className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm" />
        <textarea rows={5} value={experience} onChange={(e) => setExperience(e.target.value)} placeholder="Or type your professional experience" className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm" />
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">CV upload (optional)</label>
          <input type="file" accept=".pdf,.docx" onChange={(e) => setFile(e.target.files?.[0] || null)} className="block w-full text-sm text-slate-300" />
        </div>
        {error && <p className="text-sm text-red-300">{error}</p>}
        <div className="flex flex-col sm:flex-row gap-3">
          <button type="button" onClick={() => void startCheckout()} disabled={busy} className="flex-1 py-3 rounded-xl font-bold text-sm text-white bg-amber-600 hover:bg-amber-500 disabled:opacity-60">
            {busy ? "Please wait..." : "Pay ₦5,000 for 7 days"}
          </button>
          <button type="button" onClick={() => void generate()} disabled={busy} className="flex-1 py-3 rounded-xl font-bold text-sm text-white bg-white/10 disabled:opacity-60">
            Generate LinkedIn optimisation
          </button>
        </div>
      </div>

      {needsAuth && (
        <div className="glass-panel rounded-2xl p-6 border border-amber-500/30">
          <AuthPanel
            title="Log in before payment"
            nextPath="/linkedin-profile-optimiser"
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
          <textarea rows={16} value={content} onChange={(e) => setContent(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm" />
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => void saveEdits()} className="px-4 py-2.5 rounded-xl font-bold text-sm bg-white/10 text-white">Save edits</button>
            <button type="button" onClick={() => void download("pdf")} className="px-4 py-2.5 rounded-xl font-bold text-sm bg-white/10 text-white">Download PDF</button>
            <button type="button" onClick={() => void download("docx")} className="px-4 py-2.5 rounded-xl font-bold text-sm bg-white/10 text-white">Download Word</button>
          </div>
          <div className="rounded-2xl p-6 border border-amber-500/40 bg-amber-950/30">
            <p className="text-base text-white leading-relaxed">A stronger LinkedIn profile works best with a matching CV.</p>
            <Link href="/build/cv" className="mt-4 inline-flex items-center justify-center px-5 py-3 rounded-xl font-black text-sm text-white bg-amber-600 hover:bg-amber-500">
              CREATE A CV
            </Link>
          </div>
        </div>
      )}

      {accountEmail && (
        <div className="glass-panel rounded-2xl p-6 border border-white/10">
          <h2 className="text-lg font-bold text-white">Your LinkedIn optimisations</h2>
          <p className="mt-1 text-xs text-slate-400">Signed in as {accountEmail}. Saved work stays on this account after the pass expires.</p>
          {saved.length === 0 ? (
            <p className="mt-3 text-sm text-slate-300">No saved LinkedIn optimisations yet.</p>
          ) : (
            <div className="mt-3 space-y-2">
              {saved.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setOptimisationId(item.id);
                    setContent(item.content);
                  }}
                  className="w-full text-left p-3 rounded-xl border border-white/10 bg-white/[0.03] hover:border-amber-500/40"
                >
                  <div className="text-sm font-bold text-white">{item.title}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
