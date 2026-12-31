import { visibleCustomSections, type CvData } from "@/lib/cv-templates";
import type { LetterData } from "@/lib/letter-templates";
import { letterBody } from "@/lib/letter-templates";

export const PAGE_FILL_MAX_SCALE = 1.4;
export const PAGE_FILL_TARGET_RATIO = 0.88;
export const PAGE_FILL_TRIGGER_RATIO = 0.7;

export type PageFillKind = "cv" | "letter";

export type PageFillPlan = {
  fontScale: number;
  spacingScale: number;
  applied: boolean;
  estimatedFillRatio: number;
};

let activeFontScale = 1;
let activeSpacingScale = 1;

export function getActiveFontScale(): number {
  return activeFontScale;
}

export function getActiveSpacingScale(): number {
  return activeSpacingScale;
}

export function withPageFillScale<T>(plan: PageFillPlan, run: () => T): T {
  const previousFont = activeFontScale;
  const previousSpacing = activeSpacingScale;
  activeFontScale = plan.fontScale;
  activeSpacingScale = plan.spacingScale;
  try {
    return run();
  } finally {
    activeFontScale = previousFont;
    activeSpacingScale = previousSpacing;
  }
}

export async function withPageFillScaleAsync<T>(plan: PageFillPlan, run: () => Promise<T>): Promise<T> {
  const previousFont = activeFontScale;
  const previousSpacing = activeSpacingScale;
  activeFontScale = plan.fontScale;
  activeSpacingScale = plan.spacingScale;
  try {
    return await run();
  } finally {
    activeFontScale = previousFont;
    activeSpacingScale = previousSpacing;
  }
}

export function scaleFont(size: number): number {
  return Math.round(size * activeFontScale * 10) / 10;
}

export function scaleSpacing(value: number): number {
  return Math.round(value * activeSpacingScale);
}

export function cvContentChars(data: CvData): number {
  const parts = [
    data.fullName,
    data.title,
    data.profile,
    ...(data.skills || []),
    ...(data.experience || []).flatMap((job) => [job.title, job.company, job.period, ...(job.bullets || [])]),
    ...(data.education || []).flatMap((item) => [item.institution, item.course, item.qualification, item.period]),
    ...(data.certifications || []).flatMap((item) => [item.org, item.name, item.period]),
    ...visibleCustomSections(data).flatMap((item) => [item.heading, item.content]),
  ];
  return parts.join(" ").replace(/\s+/g, " ").trim().length;
}

export function letterContentChars(data: LetterData): number {
  return `${data.fullName} ${letterBody(data)}`.replace(/\s+/g, " ").trim().length;
}

export function plainContentChars(content: string): number {
  return (content || "").replace(/\s+/g, " ").trim().length;
}

function capacityFor(kind: PageFillKind): number {
  return kind === "cv" ? 2400 : 1800;
}

export function estimateFillRatio(charCount: number, kind: PageFillKind): number {
  return Math.max(0, charCount / capacityFor(kind));
}

export function planPageFill(input: {
  charCount: number;
  kind: PageFillKind;
  pageCount?: number;
}): PageFillPlan {
  const estimatedFillRatio = estimateFillRatio(input.charCount, input.kind);
  if ((input.pageCount && input.pageCount > 1) || estimatedFillRatio >= 1.02) {
    return { fontScale: 1, spacingScale: 1, applied: false, estimatedFillRatio };
  }
  if (estimatedFillRatio >= PAGE_FILL_TRIGGER_RATIO) {
    return { fontScale: 1, spacingScale: 1, applied: false, estimatedFillRatio };
  }

  const spacingScale = Math.min(1.25, Math.max(1, PAGE_FILL_TARGET_RATIO / Math.max(estimatedFillRatio, 0.35)));
  const remaining = PAGE_FILL_TARGET_RATIO / Math.max(estimatedFillRatio * spacingScale, 0.35);
  const fontScale = Math.min(PAGE_FILL_MAX_SCALE, Math.max(1, remaining));
  const applied = fontScale > 1.01 || spacingScale > 1.01;
  return {
    fontScale: Math.round(fontScale * 100) / 100,
    spacingScale: Math.round(spacingScale * 100) / 100,
    applied,
    estimatedFillRatio: Math.round(estimatedFillRatio * 100) / 100,
  };
}

export function applyPdfFontScale(doc: { setFontSize: (size: number) => unknown }): void {
  if (activeFontScale === 1) return;
  const original = doc.setFontSize.bind(doc);
  doc.setFontSize = ((size: number) => original(scaleFont(size))) as typeof doc.setFontSize;
}
