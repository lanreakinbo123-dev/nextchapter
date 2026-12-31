export type LetterTemplateId = "sidebar" | "navy" | "serif" | "banded" | "clean" | "compact";
export type LetterDocumentType = "cover_letter" | "personal_statement" | "statement_of_purpose" | "supporting_statement";

export interface LetterData {
  fullName: string;
  address: string;
  phone: string;
  email: string;
  content: string;
  documentType: LetterDocumentType;
}

export interface LetterTemplateMeta {
  id: LetterTemplateId;
  name: string;
  description: string;
}

export const LETTER_TEMPLATES: LetterTemplateMeta[] = [
  {
    id: "sidebar",
    name: "Executive Sidebar",
    description: "Letter layout with a light gray contact column and the letter body beside it.",
  },
  {
    id: "navy",
    name: "Navy Header",
    description: "Letter layout with a deep navy header band and gold contact accents.",
  },
  {
    id: "serif",
    name: "Modern Serif",
    description: "Letter layout with an elegant centered serif name and classic type.",
  },
  {
    id: "banded",
    name: "Banded Sections",
    description: "Letter layout with full-width gray bands around the contact block and body.",
  },
  {
    id: "clean",
    name: "Clean One-Page",
    description: "Classic single-column letter with generous whitespace.",
  },
  {
    id: "compact",
    name: "Accent Compact",
    description: "Single-column letter with an emerald accent bar and tight spacing.",
  },
];

export function isLetterTemplateId(value: unknown): value is LetterTemplateId {
  return LETTER_TEMPLATES.some((template) => template.id === value);
}

export function letterTemplateName(id: LetterTemplateId): string {
  return LETTER_TEMPLATES.find((template) => template.id === id)?.name || "Clean One-Page";
}

const HEADER_LINE = /^(personal statement\b|statement of purpose\b|supporting statement\b|target program:|institution:|cover letter\b)/i

function normalizeLine(value: string): string {
  return value.replace(/\s+/g, " ").trim().toLowerCase();
}

function isContactLine(line: string, data: LetterData, includeName = true): boolean {
  const normalized = normalizeLine(line);
  if (!normalized) return false;
  const parts = [includeName ? data.fullName : "", data.address, data.phone, data.email]
    .map(normalizeLine)
    .filter(Boolean);
  if (parts.includes(normalized)) return true;
  if (normalized.includes("|") && parts.some((part) => normalized.includes(part))) return true;
  return false;
}

/** Keep the letter body. The preview and downloads render name, address, phone, then email at the top. */
export function letterBody(data: LetterData): string {
  const lines = (data.content || "").replace(/\r\n/g, "\n").split("\n");
  let start = 0;
  while (start < lines.length) {
    const trimmed = lines[start].trim();
    if (!trimmed || HEADER_LINE.test(trimmed) || isContactLine(trimmed, data)) {
      start += 1;
      continue;
    }
    break;
  }

  let end = lines.length;
  while (end > start) {
    const trimmed = lines[end - 1].trim();
    if (!trimmed || isContactLine(trimmed, data, false)) {
      end -= 1;
      continue;
    }
    break;
  }

  return lines.slice(start, end).join("\n").trim();
}

export function letterParagraphs(data: LetterData): string[] {
  const body = letterBody(data);
  if (!body) return [];
  return body.split(/\n{2,}/).map((block) => block.trim()).filter(Boolean);
}
