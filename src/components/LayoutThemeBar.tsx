"use client";

import { useSyncExternalStore } from "react";

export const LAYOUT_STORAGE_KEY = "nextchapter_layout";
export type LayoutTheme = "black" | "white";

const listeners = new Set<() => void>();

function emitLayoutChange() {
  listeners.forEach((listener) => listener());
}

export function applyLayoutTheme(theme: LayoutTheme) {
  document.documentElement.setAttribute("data-layout", theme);
  try {
    localStorage.setItem(LAYOUT_STORAGE_KEY, theme);
  } catch {
    /* storage unavailable */
  }
  emitLayoutChange();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getLayoutSnapshot(): LayoutTheme {
  return document.documentElement.getAttribute("data-layout") === "white" ? "white" : "black";
}

function getServerLayoutSnapshot(): LayoutTheme {
  return "black";
}

export default function LayoutThemeBar() {
  const theme = useSyncExternalStore(subscribe, getLayoutSnapshot, getServerLayoutSnapshot);

  const choose = (next: LayoutTheme) => {
    applyLayoutTheme(next);
  };

  return (
    <div
      className="layout-theme-bar fixed top-0 left-0 right-0 z-[60] border-b border-white/10 bg-[#050814]"
      role="region"
      aria-label="Page background"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[52px] flex items-center justify-between gap-3">
        <p className="text-xs sm:text-sm font-semibold text-slate-200">
          Background
        </p>
        <div className="flex items-center gap-2" role="group" aria-label="Choose black or white background">
          <button
            type="button"
            onClick={() => choose("black")}
            aria-pressed={theme === "black"}
            className={`min-w-[88px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold border transition-all ${
              theme === "black"
                ? "bg-slate-950 text-white border-amber-400 shadow-md shadow-amber-900/40"
                : "bg-white/5 text-slate-300 border-white/15 hover:border-amber-400/50"
            }`}
          >
            Black
          </button>
          <button
            type="button"
            onClick={() => choose("white")}
            aria-pressed={theme === "white"}
            className={`min-w-[88px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold border transition-all ${
              theme === "white"
                ? "bg-white text-slate-900 border-amber-500 shadow-md"
                : "bg-white text-slate-800 border-white/40 hover:border-amber-400"
            }`}
          >
            White
          </button>
        </div>
      </div>
    </div>
  );
}
