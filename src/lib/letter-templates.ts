export type LetterTemplateId =
  | "navysidebar"
  | "sidebar"
  | "navy"
  | "serif"
  | "banded"
  | "clean"
  | "compact"
  | "impact"
  | "elegant"
  | "timeline"
  | "accentsidebar"
  | "rightrail";
export type LetterDocumentType = "cover_letter" | "personal_statement" | "statement_of_purpose" | "supporting_statement";

export interface LetterData {
  fullName: string;
  address: string;
  phone: string;
  email: string;
  content: string;
  documentType: LetterDocumentType;
  title?: string;
  headline?: string;
  website?: string;
}

export interface LetterTemplateMeta {
  id: LetterTemplateId;
  name: string;
  description: string;
  isNew?: boolean;
}

export const NEW_LETTER_TEMPLATE_IDS: LetterTemplateId[] = ["impact", "elegant", "timeline", "accentsidebar", "rightrail"];

export const LETTER_TEMPLATES: LetterTemplateMeta[] = [
  {
    id: "navysidebar",
    name: "Navy Sidebar",
    description: "Letter layout with a navy header, gold rule, and a light contact column.",
  },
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
  {
    id: "impact",
    name: "Impact Two-Column",
    description: "Letter layout with a bold name, accent headline, and a single-column body.",
    isNew: true,
  },
  {
    id: "elegant",
    name: "Elegant Centred",
    description: "Letter layout with a centred letter-spaced name, bronze rule, and a slim contact column.",
    isNew: true,
  },
  {
    id: "timeline",
    name: "Minimal Timeline",
    description: "Letter layout with a stacked name, contact at the top, and a single-column body.",
    isNew: true,
  },
  {
    id: "accentsidebar",
    name: "Accent Sidebar",
    description: "Letter layout with a gold-accent sidebar and a single-column body.",
    isNew: true,
  },
  {
    id: "rightrail",
    name: "Bold Right Rail",
    description: "Letter layout with a large stacked name and a right contact rail.",
    isNew: true,
  },
];

export function isNewLetterTemplate(id: string): boolean {
  return NEW_LETTER_TEMPLATE_IDS.includes(id as LetterTemplateId);
}

export function letterHeadline(data: LetterData): string {
  if (data.headline?.trim()) return data.headline.trim();
  if (data.documentType === "personal_statement") return data.title ? `Personal Statement — ${data.title}` : "Personal Statement";
  if (data.documentType === "statement_of_purpose") return data.title ? `Statement of Purpose — ${data.title}` : "Statement of Purpose";
  if (data.documentType === "supporting_statement") return "Supporting Statement";
  return data.title || "";
}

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
