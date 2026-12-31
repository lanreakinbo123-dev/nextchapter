import jsPDF from "jspdf";
import { LetterData, LetterTemplateId, letterParagraphs } from "./letter-templates";
import { applyPdfFontScale, getActiveSpacingScale, letterContentChars, planPageFill, scaleFont, withPageFillScale } from "./page-fill";

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const M = 42;

const clean = (t: string) => (t || "").replace(/₦/g, "NGN").replace(/→/g, "->");

function wrap(doc: jsPDF, text: string, width: number): string[] {
  return doc.splitTextToSize(clean(text), width) as string[];
}

function headerLines(data: LetterData): string[] {
  return [data.address, data.phone, data.email].map((line) => line.trim()).filter(Boolean);
}

function writeBody(
  doc: jsPDF,
  data: LetterData,
  x: number,
  yStart: number,
  width: number,
  options: { size?: number; leading?: number; font?: string; color?: [number, number, number]; onPage?: () => number } = {}
): number {
  const size = scaleFont(options.size ?? 10);
  const leading = (options.leading ?? 13.5) * getActiveSpacingScale();
  const font = options.font ?? "helvetica";
  const color = options.color ?? [51, 65, 85];
  let y = yStart;

  const ensure = (needed: number) => {
    if (y + needed > PAGE_H - 42) {
      doc.addPage();
      y = options.onPage ? options.onPage() : M + 8;
    }
  };

  const paragraphs = letterParagraphs(data);
  if (!paragraphs.length) {
    doc.setFont(font, "normal");
    doc.setFontSize(size);
    doc.setTextColor(...color);
    doc.text("Generate a document to preview it here.", x, y);
    return y + leading;
  }

  for (const paragraph of paragraphs) {
    const lines = wrap(doc, paragraph, width);
    ensure(lines.length * leading + 8);
    doc.setFont(font, "normal");
    doc.setFontSize(size);
    doc.setTextColor(...color);
    lines.forEach((line, index) => doc.text(line, x, y + index * leading));
    y += lines.length * leading + 8;
  }
  return y;
}

function renderSidebar(doc: jsPDF, data: LetterData) {
  const leftW = 168;
  const rightX = leftW + 18;
  const rightW = PAGE_W - rightX - M;

  const paint = () => {
    doc.setFillColor(246, 247, 249);
    doc.rect(0, 0, leftW, PAGE_H, "F");
  };

  paint();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(70, 70, 78);
  const nameLines = wrap(doc, data.fullName.toUpperCase(), leftW - 28);
  nameLines.forEach((line, index) => doc.text(line, 16, 48 + index * 16));
  let yLeft = 48 + nameLines.length * 16 + 10;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(90, 90, 100);
  headerLines(data).forEach((line) => {
    const wrapped = wrap(doc, line, leftW - 28);
    wrapped.forEach((part, index) => doc.text(part, 16, yLeft + index * 11));
    yLeft += wrapped.length * 11 + 4;
  });

  writeBody(doc, data, rightX, 52, rightW, {
    onPage: () => {
      paint();
      return 48;
    },
  });
}

function renderNavy(doc: jsPDF, data: LetterData) {
  const lines = headerLines(data);
  const bandH = 78 + lines.length * 13;
  doc.setFillColor(23, 48, 76);
  doc.rect(0, 0, PAGE_W, bandH, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(255, 255, 255);
  doc.text(clean(data.fullName.toUpperCase()), PAGE_W / 2, 40, { align: "center", charSpace: 2 });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(217, 180, 91);
  lines.forEach((line, index) => {
    doc.text(clean(line), PAGE_W / 2, 60 + index * 13, { align: "center" });
  });
  writeBody(doc, data, M, bandH + 28, PAGE_W - 2 * M);
}

function renderSerif(doc: jsPDF, data: LetterData) {
  doc.setFont("times", "normal");
  doc.setFontSize(22);
  doc.setTextColor(35, 35, 42);
  doc.text(clean(data.fullName.toUpperCase()), PAGE_W / 2, M + 18, { align: "center", charSpace: 3 });
  doc.setFont("times", "normal");
  doc.setFontSize(10);
  doc.setTextColor(80, 82, 90);
  headerLines(data).forEach((line, index) => {
    doc.text(clean(line), PAGE_W / 2, M + 38 + index * 13, { align: "center" });
  });
  const lineY = M + 38 + headerLines(data).length * 13 + 8;
  doc.setDrawColor(185, 185, 192);
  doc.setLineWidth(0.7);
  doc.line(M, lineY, PAGE_W - M, lineY);
  writeBody(doc, data, M, lineY + 22, PAGE_W - 2 * M, { font: "times", size: 11, leading: 15 });
}

function renderBanded(doc: jsPDF, data: LetterData) {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(20);
  doc.setTextColor(105, 108, 115);
  doc.text(clean(data.fullName.toUpperCase()), PAGE_W / 2, M + 16, { align: "center", charSpace: 3 });
  doc.setFontSize(9);
  doc.setTextColor(120, 122, 130);
  headerLines(data).forEach((line, index) => {
    doc.text(clean(line), PAGE_W / 2, M + 34 + index * 12, { align: "center" });
  });
  let y = M + 34 + headerLines(data).length * 12 + 12;
  doc.setFillColor(229, 231, 233);
  doc.rect(M, y, PAGE_W - 2 * M, 10, "F");
  writeBody(doc, data, M, y + 26, PAGE_W - 2 * M);
}

function renderClean(doc: jsPDF, data: LetterData) {
  let y = M + 8;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(25, 28, 34);
  doc.text(clean(data.fullName), M, y);
  y += 16;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(110, 112, 120);
  headerLines(data).forEach((line) => {
    doc.text(clean(line), M, y);
    y += 12;
  });
  y += 4;
  doc.setDrawColor(225, 227, 232);
  doc.setLineWidth(0.7);
  doc.line(M, y, PAGE_W - M, y);
  y += 10;
  doc.setFillColor(5, 150, 105);
  doc.rect(M, y, 22, 1.5, "F");
  writeBody(doc, data, M, y + 18, PAGE_W - 2 * M);
}

function renderCompact(doc: jsPDF, data: LetterData) {
  doc.setFillColor(5, 150, 105);
  doc.rect(0, 0, PAGE_W, 5, "F");
  let y = M + 6;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(20, 24, 30);
  doc.text(clean(data.fullName), M, y);
  y += 14;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(90, 92, 100);
  headerLines(data).forEach((line) => {
    doc.text(clean(line), M, y);
    y += 11;
  });
  y += 4;
  doc.setDrawColor(230, 231, 235);
  doc.setLineWidth(0.6);
  doc.line(M, y, PAGE_W - M, y);
  writeBody(doc, data, M, y + 16, PAGE_W - 2 * M, {
    size: 9.5,
    leading: 12.5,
    onPage: () => {
      doc.setFillColor(5, 150, 105);
      doc.rect(0, 0, PAGE_W, 4, "F");
      return M + 8;
    },
  });
}

function buildLetterDoc(data: LetterData, template: LetterTemplateId) {
  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  applyPdfFontScale(doc);
  switch (template) {
    case "sidebar":
      renderSidebar(doc, data);
      break;
    case "navy":
      renderNavy(doc, data);
      break;
    case "serif":
      renderSerif(doc, data);
      break;
    case "banded":
      renderBanded(doc, data);
      break;
    case "clean":
      renderClean(doc, data);
      break;
    case "compact":
      renderCompact(doc, data);
      break;
  }
  return doc;
}

export function buildLetterPdfBuffer(data: LetterData, template: LetterTemplateId): Buffer {
  const first = buildLetterDoc(data, template);
  const plan = planPageFill({ charCount: letterContentChars(data), kind: "letter", pageCount: first.getNumberOfPages() });
  if (!plan.applied) return Buffer.from(first.output("arraybuffer"));
  const scaled = withPageFillScale(plan, () => buildLetterDoc(data, template));
  if (scaled.getNumberOfPages() !== 1) return Buffer.from(first.output("arraybuffer"));
  return Buffer.from(scaled.output("arraybuffer"));
}
