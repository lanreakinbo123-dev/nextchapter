import { visibleCustomSections, type CvCustomSection, type CvData } from "@/lib/cv-templates";

export function splitName(fullName: string): { first: string; last: string } {
  const parts = (fullName || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return { first: "", last: "" };
  if (parts.length === 1) return { first: parts[0], last: "" };
  return { first: parts.slice(0, -1).join(" "), last: parts[parts.length - 1] };
}

export function findCustomSection(data: CvData, headings: string[]): CvCustomSection | undefined {
  const wanted = headings.map((heading) => heading.trim().toLowerCase());
  return visibleCustomSections(data).find((section) => wanted.includes(section.heading.trim().toLowerCase()));
}

export function leftoverCustomSections(data: CvData, usedHeadings: string[]): CvCustomSection[] {
  const used = new Set(usedHeadings.map((heading) => heading.trim().toLowerCase()));
  return visibleCustomSections(data).filter((section) => !used.has(section.heading.trim().toLowerCase()));
}

export function splitLines(content: string): string[] {
  return (content || "")
    .split(/\n+|;\s+|\.\s+(?=[A-Z])/)
    .map((line) => line.replace(/^[\s•\-]+/, "").trim())
    .filter(Boolean);
}

export function languageRows(data: CvData): Array<{ name: string; level: string; score: number }> {
  const section = findCustomSection(data, ["Languages", "Language"]);
  if (!section) return [];
  return splitLines(section.content).map((line) => {
    const [namePart, levelPart] = line.split(/\s+[—–-]\s+|:\s+/);
    const level = (levelPart || "Fluent").trim();
    const lower = level.toLowerCase();
    const score = /native|fluent|full/.test(lower) ? 5 : /advanced|proficient/.test(lower) ? 4 : /intermediate|conversational/.test(lower) ? 3 : 2;
    return { name: (namePart || line).trim(), level, score };
  });
}

export function achievementItems(data: CvData): Array<{ title: string; detail: string }> {
  const awards = findCustomSection(data, ["Awards", "Award", "Achievement", "Achievements"]);
  if (awards) {
    return splitLines(awards.content).map((line) => ({ title: line, detail: "" }));
  }
  return data.experience.slice(0, 3).flatMap((job) =>
    job.bullets.slice(0, 1).map((bullet) => ({ title: job.title, detail: bullet }))
  );
}

export function referenceBlocks(data: CvData): string[] {
  const section = findCustomSection(data, ["References", "Reference", "Referees"]);
  if (!section) return [];
  const blocks = section.content
    .split(/\n{2,}|\s+\|\s+/)
    .map((block) => block.trim())
    .filter(Boolean);
  return blocks.length ? blocks : splitLines(section.content);
}

export function headlineSpecialisms(data: CvData): string {
  const skills = data.skills.slice(0, 2);
  return [data.title, ...skills].filter(Boolean).join(" | ");
}
