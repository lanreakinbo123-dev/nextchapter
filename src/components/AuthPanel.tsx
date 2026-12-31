"use client";

import { useEffect, useState } from "react";

const RESUME_KEY = "nextchapter_resume_after_auth";

export function rememberAuthResume(path: string, action?: string) {
  try {
    localStorage.setItem(RESUME_KEY, JSON.stringify({ path, action: action || "" }));
  } catch {
    /* storage unavailable */
  }
}

export function readAuthResume(): { path: string; action: string } | null {
  try {
    const raw = localStorage.getItem(RESUME_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as { path: string; action: string };
  } catch {
    return null;
  }
}

export function clearAuthResume() {
  try {
    localStorage.removeItem(RESUME_KEY);
  } catch {
    /* storage unavailable */
  }
}

export default function AuthPanel({
  title = "Log in to continue",
  nextPath,
  resumeAction,
  onAuthenticated,
}: {
  title?: string;
  nextPath: string;
  resumeAction?: string;
  onAuthenticated: (email: string) => void | Promise<void>;
}) {
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authMethod, setAuthMethod] = useState<"password" | "code">("code");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void fetch("/api/auth/me", { credentials: "include" })
      .then((res) => res.json())
      .then((data) => setGoogleEnabled(Boolean(data.googleEnabled)))
      .catch(() => setGoogleEnabled(false));
  }, []);

  const googleHref = `/api/auth/google?next=${encodeURIComponent(nextPath)}`;

  const finish = async (accountEmail: string) => {
    clearAuthResume();
    await onAuthenticated(accountEmail);
  };

  const submitPassword = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/auth/${authMode}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok || !data.email) throw new Error(data.error || "Could not log in.");
      await finish(data.email);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not log in.");
    } finally {
      setBusy(false);
    }
  };

  const requestCode = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/code/request", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not send the login code.");
      setCodeSent(true);
      setNotice("Check your email for a 6-digit code.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the login code.");
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/code/verify", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const data = await res.json();
      if (!res.ok || !data.email) throw new Error(data.error || "Could not verify that code.");
      await finish(data.email);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not verify that code.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <h2 className="text-lg font-bold text-white">{title}</h2>
      <p className="text-sm text-slate-300">Continue with Google, or use a one-time email code.</p>
      {googleEnabled ? (
        <a
          href={googleHref}
          onClick={() => rememberAuthResume(nextPath, resumeAction)}
          className="w-full py-3 rounded-xl font-bold text-sm text-slate-900 bg-white hover:bg-slate-100 border border-white/20 flex items-center justify-center gap-2"
        >
          Continue with Google
        </a>
      ) : null}
      {googleEnabled ? <p className="text-center text-[11px] uppercase tracking-wider text-slate-400">or use email</p> : null}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => { setAuthMode("login"); setError(""); }} className={`py-2 rounded-lg text-sm font-bold ${authMode === "login" ? "bg-amber-600 text-white" : "bg-white/5 text-slate-300"}`}>
          Log in
        </button>
        <button type="button" onClick={() => { setAuthMode("register"); setAuthMethod("password"); setError(""); }} className={`py-2 rounded-lg text-sm font-bold ${authMode === "register" ? "bg-amber-600 text-white" : "bg-white/5 text-slate-300"}`}>
          Create account
        </button>
      </div>
      {authMode === "login" ? (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setAuthMethod("code")} className={`py-2 rounded-lg text-xs font-bold ${authMethod === "code" ? "bg-white/15 text-white" : "bg-white/5 text-slate-300"}`}>
            Email code
          </button>
          <button type="button" onClick={() => setAuthMethod("password")} className={`py-2 rounded-lg text-xs font-bold ${authMethod === "password" ? "bg-white/15 text-white" : "bg-white/5 text-slate-300"}`}>
            Password
          </button>
        </div>
      ) : null}
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (authMode === "login" && authMethod === "code") {
            if (codeSent) void verifyCode();
            else void requestCode();
            return;
          }
          void submitPassword();
        }}
      >
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm" />
        {authMode === "register" || authMethod === "password" ? (
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password, 8+ characters" className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm" />
        ) : codeSent ? (
          <input type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6-digit code" className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm" />
        ) : null}
        {notice ? <p className="text-xs text-emerald-300">{notice}</p> : null}
        {error ? <p className="text-xs text-red-300">{error}</p> : null}
        <button type="submit" disabled={busy} className="w-full py-3 rounded-xl font-bold text-sm text-white bg-amber-600 hover:bg-amber-500 disabled:opacity-60">
          {busy ? "Please wait..." : authMode === "register" ? "Create account and continue" : authMethod === "code" ? (codeSent ? "Verify code" : "Email me a one-time code") : "Log in and continue"}
        </button>
      </form>
    </div>
  );
}
