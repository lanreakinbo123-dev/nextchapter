import { GUEST_DRAFT_KEY } from "@/lib/sample-documents";

export function readGuestDraft<T>(): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(GUEST_DRAFT_KEY) || window.sessionStorage.getItem(GUEST_DRAFT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function writeGuestDraft(value: unknown): void {
  if (typeof window === "undefined") return;
  const raw = JSON.stringify(value);
  try {
    window.localStorage.setItem(GUEST_DRAFT_KEY, raw);
  } catch {
    try {
      window.sessionStorage.setItem(GUEST_DRAFT_KEY, raw);
    } catch {
      /* storage unavailable */
    }
  }
}

export function clearGuestDraft(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(GUEST_DRAFT_KEY);
    window.sessionStorage.removeItem(GUEST_DRAFT_KEY);
  } catch {
    /* storage unavailable */
  }
}
