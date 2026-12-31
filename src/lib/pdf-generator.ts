import jsPDF from "jspdf";

import { CvData, CvTemplateId, visibleCustomSections } from "./cv-templates";
import { renderAccentSidebar, renderElegant, renderImpact, renderRightRail, renderTimeline } from "./pdf-new-templates";
import { applyPdfFontScale, cvContentChars, planPageFill, plainContentChars, withPageFillScale } from "./page-fill";
import { wrapPdfText } from "./text-wrap";

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const M = 42;

// ₦ and → are not in WinAnsi — replace so they render in standard fonts
const clean = (t: string) => (t || "").replace(/₦/g, "NGN").replace(/→/g, "->");

function wrap(doc: jsPDF, text: string, width: number): string[] {
  return wrapPdfText(doc, clean(text), width);
}

/* ------------------------------------------------------------------ */
/* Plain text document (cover letters, personal statements, paste CV)  */
/* ------------------------------------------------------------------ */
function buildPlainDoc(
  title: string,
  content: string,
  theme: "emerald" | "classic" | "minimal" = "emerald"
) {
  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  applyPdfFontScale(doc);
  const maxWidth = PAGE_W - M * 2;
  let y = 50;

  if (theme === "emerald") {
    doc.setFillColor(5, 150, 105);
    doc.rect(0, 0, PAGE_W, 6, "F");
  } else if (theme === "classic") {
    doc.setFillColor(30, 41, 59);
    doc.rect(0, 0, PAGE_W, 6, "F");
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  if (theme === "emerald") doc.setTextColor(4, 120, 87);
  else doc.setTextColor(17, 24, 39);
  doc.text(clean(title), M, y);
  y += 24;

  doc.setDrawColor(229, 231, 235);
  doc.setLineWidth(0.75);
  doc.line(M, y, PAGE_W - M, y);
  y += 18;

  const lines = content.split("\n");

  for (const line of lines) {
    const trimmed = line.trim();

    if (y > PAGE_H - 50) {
      doc.addPage();
      y = 50;
      if (theme === "emerald") {
        doc.setFillColor(5, 150, 105);
        doc.rect(0, 0, PAGE_W, 4, "F");
      }
    }

    if (!trimmed) {
      y += 8;
      continue;
    }

    const isHeader =
      trimmed === trimmed.toUpperCase() &&
      trimmed.length > 3 &&
      !trimmed.includes("•") &&
      !trimmed.includes("|") &&
      trimmed.length < 50;

    if (isHeader) {
      y += 8;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      if (theme === "emerald") doc.setTextColor(4, 120, 87);
      else doc.setTextColor(15, 23, 42);
      doc.text(clean(trimmed), M, y);
      y += 4;
      doc.setDrawColor(209, 213, 219);
      doc.setLineWidth(0.5);
      doc.line(M, y, M + 140, y);
      y += 14;
    } else if (trimmed.startsWith("•") || trimmed.startsWith("-")) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(51, 65, 85);
      const wrapped = doc.splitTextToSize(clean(trimmed.replace(/^[•\-]\s*/, "")), maxWidth - 14) as string[];
      doc.setFillColor(16, 185, 129);
      doc.circle(M + 4, y - 3, 2, "F");
      doc.text(wrapped, M + 14, y);
      y += wrapped.length * 13 + 3;
    } else {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(51, 65, 85);
      const wrapped = doc.splitTextToSize(clean(trimmed), maxWidth) as string[];
      doc.text(wrapped, M, y);
      y += wrapped.length * 13 + 2;
    }
  }

  return doc;
}

export function generatePdfDocument(
  title: string,
  content: string,
  theme: "emerald" | "classic" | "minimal" = "emerald"
) {
  const doc = buildPlainDoc(title, content, theme);
  const safeFilename = title.replace(/[^a-zA-Z0-9_\-\s]/g, "").replace(/\s+/g, "_");
  doc.save(`${safeFilename}.pdf`);
}

export function buildPlainPdfBuffer(
  title: string,
  content: string,
  theme: "emerald" | "classic" | "minimal" = "emerald"
): Buffer {
  const first = buildPlainDoc(title, content, theme);
  const plan = planPageFill({ charCount: plainContentChars(`${title} ${content}`), kind: "letter", pageCount: first.getNumberOfPages() });
  if (!plan.applied) return Buffer.from(first.output("arraybuffer"));
  const scaled = withPageFillScale(plan, () => buildPlainDoc(title, content, theme));
  if (scaled.getNumberOfPages() !== 1) return Buffer.from(first.output("arraybuffer"));
  return Buffer.from(scaled.output("arraybuffer"));
}

/* ================================================================== */
/* Template-aware CV PDF renderers                                      */
/* ================================================================== */

type RGB = [number, number, number];

function renderSidebar(doc: jsPDF, d: CvData) {
  const LX = M, LW = 146;
  const RX = M + 184, RW = PAGE_W - RX - M;
  const headerY = M + 34;
  let yL = 0, yR = 0;

  const paintBg = (top: number) => {
    doc.setFillColor(246, 247, 249);
    doc.rect(LX - 10, top, LW + 20, PAGE_H - top, "F");
  };

  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(70, 70, 78);
  doc.text(clean(d.fullName.toUpperCase()), PAGE_W / 2, headerY, { align: "center", charSpace: 3 });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(130, 130, 140);
  doc.text(clean(d.title.toUpperCase()), PAGE_W / 2, headerY + 16, { align: "center", charSpace: 2 });
  doc.setDrawColor(190, 190, 198);
  doc.setLineWidth(0.8);
  doc.line(LX - 10, headerY + 28, PAGE_W - M + 10, headerY + 28);

  paintBg(headerY + 36);
  yL = headerY + 52;
  yR = headerY + 52;

  const ensureL = (n: number) => {
    if (yL + n > PAGE_H - 40) {
      doc.addPage();
      paintBg(8);
      yL = M + 10;
    }
  };
  const ensureR = (n: number) => {
    if (yR + n > PAGE_H - 40) {
      doc.addPage();
      paintBg(8);
      yR = M + 10;
    }
  };

  const headL = (t: string) => {
    ensureL(36);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(90, 90, 100);
    doc.text(clean(t), LX, yL, { charSpace: 1.5 });
    yL += 5;
    doc.setDrawColor(200, 200, 206);
    doc.setLineWidth(0.5);
    doc.line(LX, yL, LX + LW, yL);
    yL += 12;
  };
  const headR = (t: string) => {
    ensureR(30);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(90, 90, 100);
    doc.text(clean(t), RX, yR, { charSpace: 1.5 });
    yR += 13;
  };
  const textL = (
    t: string,
    o: { bold?: boolean; size?: number; color?: RGB; gap?: number } = {}
  ) => {
    const size = o.size || 8;
    const lines = wrap(doc, t, LW);
    ensureL(lines.length * size + 6);
    doc.setFont("helvetica", o.bold ? "bold" : "normal");
    doc.setFontSize(size);
    if (o.color) doc.setTextColor(...o.color);
    else doc.setTextColor(85, 85, 95);
    lines.forEach((ln, i) => doc.text(ln, LX, yL + i * (size + 1.5)));
    yL += lines.length * (size + 1.5) + (o.gap ?? 4);
  };
  const bulletR = (t: string) => {
    const lines = wrap(doc, t, RW - 10);
    ensureR(lines.length * 10.5 + 6);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(140, 140, 150);
    doc.text("•", RX, yR);
    doc.setTextColor(80, 80, 90);
    lines.forEach((ln, i) => doc.text(ln, RX + 8, yR + i * 10.5));
    yR += lines.length * 10.5 + 2;
  };

  // LEFT column
  headL("Contact");
  [d.phone, d.email, d.website, d.location].forEach((c) => c && textL(c, { gap: 5 }));
  yL += 6;
  headL("Skills");
  d.skills.forEach((s) => textL(s, { gap: 3.5 }));
  yL += 6;
  headL("Education");
  d.education.forEach((e) => {
    textL(e.course, { bold: true, size: 8.5, gap: 1 });
    textL(e.institution, { bold: true, size: 8.5, gap: 1 });
    textL(e.period, { size: 7.5, color: [130, 130, 140], gap: 1 });
    if (e.qualification) textL(e.qualification, { size: 7.5, color: [110, 110, 120], gap: 5 });
  });
  yL += 4;
  headL("Certifications");
  d.certifications.forEach((c) => {
    textL(c.name, { bold: true, size: 8, gap: 0.5 });
    textL(c.org, { size: 7.5, gap: 0.5 });
    textL(c.period, { size: 7.5, color: [130, 130, 140], gap: 5 });
  });

  // RIGHT column
  headR("Profile");
  const profLines = wrap(doc, d.profile, RW);
  ensureR(profLines.length * 11 + 10);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(80, 80, 90);
  profLines.forEach((ln, i) => doc.text(ln, RX, yR + i * 11));
  yR += profLines.length * 11 + 10;
  headR("Work Experience");
  d.experience.forEach((j) => {
    ensureR(34);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(40, 40, 48);
    const tlines = wrap(doc, j.title, RW - 50);
    tlines.forEach((ln, i) => doc.text(ln, RX, yR + i * 10.5));
    yR += tlines.length * 10.5 + 1;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(130, 130, 140);
    doc.text(clean(j.company), RX, yR);
    doc.text(clean(j.period), RX + RW, yR, { align: "right" });
    yR += 12;
    j.bullets.forEach((b) => bulletR(b));
    yR += 6;
  });
  visibleCustomSections(d).forEach((section) => {
    headR(section.heading);
    const lines = wrap(doc, section.content, RW);
    ensureR(lines.length * 11 + 8);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(80, 80, 90);
    lines.forEach((ln, i) => doc.text(ln, RX, yR + i * 11));
    yR += lines.length * 11 + 8;
  });
}

function renderNavy(doc: jsPDF, d: CvData) {
  const NAVY: RGB = [23, 48, 76];
  const GOLD: RGB = [196, 158, 74];

  doc.setFillColor(...NAVY);
  doc.rect(0, 0, PAGE_W, 104, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(21);
  doc.setTextColor(255, 255, 255);
  doc.text(clean(d.fullName.toUpperCase()), PAGE_W / 2, 52, { align: "center", charSpace: 3 });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...GOLD);
  doc.text(clean(d.title.toUpperCase()), PAGE_W / 2, 74, { align: "center", charSpace: 2 });

  const LX = M, LW = 140;
  const RX = M + 178, RW = PAGE_W - RX - M;
  let yL = 128, yR = 128;

  const ensureL = (n: number) => {
    if (yL + n > PAGE_H - 40) {
      doc.addPage();
      yL = M + 10;
    }
  };
  const ensureR = (n: number) => {
    if (yR + n > PAGE_H - 40) {
      doc.addPage();
      yR = M + 10;
    }
  };

  const headL = (t: string) => {
    ensureL(34);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(23, 48, 76);
    doc.text(clean(t), LX, yL, { charSpace: 1.5 });
    yL += 12;
  };
  const headR = (t: string) => {
    ensureR(30);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(23, 48, 76);
    doc.text(clean(t), RX, yR, { charSpace: 1.5 });
    yR += 13;
  };
  const contactL = (t: string) => {
    const lines = wrap(doc, t, LW - 12);
    ensureL(lines.length * 9 + 4);
    doc.setFillColor(...GOLD);
    doc.circle(LX + 2.5, yL - 2.5, 1.8, "F");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(85, 85, 95);
    lines.forEach((ln, i) => doc.text(ln, LX + 10, yL + i * 9));
    yL += lines.length * 9 + 3;
  };
  const textL = (t: string, o: { bold?: boolean; size?: number; color?: RGB; gap?: number } = {}) => {
    const size = o.size || 8;
    const lines = wrap(doc, t, LW);
    ensureL(lines.length * size + 6);
    doc.setFont("helvetica", o.bold ? "bold" : "normal");
    doc.setFontSize(size);
    if (o.color) doc.setTextColor(...o.color);
    else doc.setTextColor(85, 85, 95);
    lines.forEach((ln, i) => doc.text(ln, LX, yL + i * (size + 1.5)));
    yL += lines.length * (size + 1.5) + (o.gap ?? 4);
  };
  const bulletR = (t: string) => {
    const lines = wrap(doc, t, RW - 10);
    ensureR(lines.length * 10.5 + 6);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(140, 140, 150);
    doc.text("•", RX, yR);
    doc.setTextColor(80, 80, 90);
    lines.forEach((ln, i) => doc.text(ln, RX + 8, yR + i * 10.5));
    yR += lines.length * 10.5 + 2;
  };

  headL("Contact");
  [d.phone, d.email, d.website, d.location].forEach((c) => c && contactL(c));
  yL += 6;
  headL("Skills");
  d.skills.forEach((s) => textL(s, { gap: 3.5 }));
  yL += 6;
  headL("Education");
  d.education.forEach((e) => {
    textL(e.qualification || e.course, { bold: true, size: 8.5, gap: 1 });
    textL(e.institution, { size: 8, gap: 1 });
    textL(e.period, { size: 7.5, color: [130, 130, 140], gap: 5 });
  });
  yL += 4;
  headL("Certifications");
  d.certifications.forEach((c) => {
    textL(c.name, { bold: true, size: 8, gap: 0.5 });
    textL(c.org, { size: 7.5, gap: 0.5 });
    textL(c.period, { size: 7.5, color: [130, 130, 140], gap: 5 });
  });

  headR("Summary");
  const profLines = wrap(doc, d.profile, RW);
  ensureR(profLines.length * 11 + 10);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(80, 80, 90);
  profLines.forEach((ln, i) => doc.text(ln, RX, yR + i * 11));
  yR += profLines.length * 11 + 10;
  headR("Professional Experience");
  d.experience.forEach((j) => {
    ensureR(34);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(40, 40, 48);
    doc.text(clean(j.title), RX, yR);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(130, 130, 140);
    doc.text(clean(j.period), RX + RW, yR, { align: "right" });
    yR += 10;
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 130);
    doc.text(clean(j.company), RX, yR);
    yR += 12;
    j.bullets.forEach((b) => bulletR(b));
    yR += 6;
  });
  visibleCustomSections(d).forEach((section) => {
    headR(section.heading);
    const lines = wrap(doc, section.content, RW);
    ensureR(lines.length * 11 + 8);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(80, 80, 90);
    lines.forEach((ln, i) => doc.text(ln, RX, yR + i * 11));
    yR += lines.length * 11 + 8;
  });
}

function renderSerif(doc: jsPDF, d: CvData) {
  doc.setFont("times", "normal");
  doc.setFontSize(28);
  doc.setTextColor(35, 35, 42);
  doc.text(clean(d.fullName.toUpperCase()), PAGE_W / 2, M + 30, { align: "center", charSpace: 5 });
  doc.setDrawColor(185, 185, 192);
  doc.setLineWidth(0.7);
  const lineY = M + 44;
  doc.line(M, lineY, PAGE_W - M, lineY);

  const colW = (PAGE_W - 2 * M - 24) / 2;
  const LX = M, RX = M + colW + 24;
  let yL = lineY + 28, yR = lineY + 28;

  const ensureL = (n: number) => {
    if (yL + n > PAGE_H - 40) {
      doc.addPage();
      yL = M + 10;
    }
  };
  const ensureR = (n: number) => {
    if (yR + n > PAGE_H - 40) {
      doc.addPage();
      yR = M + 10;
    }
  };
  const headAt = (x: number, y: number, t: string) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(55, 55, 65);
    doc.text(clean(t), x, y, { charSpace: 2 });
  };

  // LEFT
  const headL = (t: string) => {
    ensureL(34);
    headAt(LX, yL, t);
    yL += 13;
  };
  const textL = (t: string, o: { bold?: boolean; size?: number; color?: RGB; gap?: number } = {}) => {
    const size = o.size || 8.5;
    const lines = wrap(doc, t, colW);
    ensureL(lines.length * size + 6);
    doc.setFont("times", o.bold ? "bold" : "normal");
    doc.setFontSize(size);
    if (o.color) doc.setTextColor(...o.color);
    else doc.setTextColor(85, 85, 95);
    lines.forEach((ln, i) => doc.text(ln, LX, yL + i * (size + 2)));
    yL += lines.length * (size + 2) + (o.gap ?? 4);
  };

  headL("Contact");
  [d.phone, d.email, d.website, d.location].forEach((c) => c && textL(c, { gap: 4 }));
  yL += 6;
  headL("Education");
  d.education.forEach((e) => {
    textL(e.institution, { bold: true, size: 8.5, gap: 1 });
    textL(e.course, { size: 8, gap: 1 });
    textL(e.period, { size: 7.5, color: [130, 130, 140], gap: 5 });
  });
  yL += 4;
  headL("Skills");
  d.skills.forEach((s) => textL("» " + s, { gap: 3 }));
  yL += 6;
  headL("Certification");
  d.certifications.forEach((c) => {
    textL(c.name, { bold: true, size: 8, gap: 0.5 });
    textL(c.org, { size: 7.5, gap: 0.5 });
    textL(c.period, { size: 7.5, color: [130, 130, 140], gap: 5 });
  });

  // RIGHT
  const headR = (t: string) => {
    ensureR(34);
    headAt(RX, yR, t);
    yR += 13;
  };
  headR("About Me");
  const profLines = wrap(doc, d.profile, colW);
  ensureR(profLines.length * 11 + 8);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(80, 80, 90);
  profLines.forEach((ln, i) => doc.text(ln, RX, yR + i * 11));
  yR += profLines.length * 11 + 10;
  headR("Work Experience");
  d.experience.forEach((j) => {
    ensureR(36);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(40, 40, 48);
    doc.text(clean(j.title), RX, yR);
    yR += 10;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 130);
    doc.text(`${clean(j.company)} (${clean(j.period)})`, RX, yR);
    yR += 11;
    j.bullets.forEach((b) => {
      const lines = wrap(doc, b, colW - 8);
      ensureR(lines.length * 10 + 4);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(140, 140, 150);
      doc.text("•", RX, yR);
      doc.setTextColor(80, 80, 90);
      lines.forEach((ln, i) => doc.text(ln, RX + 7, yR + i * 10));
      yR += lines.length * 10 + 2;
    });
    yR += 6;
  });
  visibleCustomSections(d).forEach((section) => {
    headR(section.heading);
    const lines = wrap(doc, section.content, colW);
    ensureR(lines.length * 10 + 8);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(80, 80, 90);
    lines.forEach((ln, i) => doc.text(ln, RX, yR + i * 10));
    yR += lines.length * 10 + 8;
  });
}

function renderBanded(doc: jsPDF, d: CvData) {
  let y = 0;
  const ensure = (n: number) => {
    if (y + n > PAGE_H - 40) {
      doc.addPage();
      y = M + 10;
    }
  };
  const band = (t: string) => {
    ensure(36);
    doc.setFillColor(229, 231, 233);
    doc.rect(M, y, PAGE_W - 2 * M, 15, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(90, 95, 102);
    doc.text(clean(t), M + 6, y + 10, { charSpace: 1.5 });
    y += 28;
  };

  doc.setFont("helvetica", "normal");
  doc.setFontSize(23);
  doc.setTextColor(105, 108, 115);
  doc.text(clean(d.fullName.toUpperCase()), PAGE_W / 2, M + 22, { align: "center", charSpace: 4 });
  doc.setFontSize(9);
  doc.setTextColor(150, 152, 158);
  doc.text(clean(d.title.toUpperCase()), PAGE_W / 2, M + 38, { align: "center", charSpace: 2 });
  y = M + 58;

  const colW2 = (PAGE_W - 2 * M - 20) / 2;

  band("Contact Info");
  const items = [d.phone, d.email, d.website, d.location].filter(Boolean);
  items.forEach((it, i) => {
    const x = i % 2 === 0 ? M : M + colW2 + 20;
    const row = Math.floor(i / 2);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(80, 82, 90);
    doc.text(clean(it), x, y + row * 12);
  });
  y += Math.ceil(items.length / 2) * 12 + 12;

  band("Profile");
  const plines = wrap(doc, d.profile, PAGE_W - 2 * M);
  ensure(plines.length * 10.5 + 8);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(80, 82, 90);
  plines.forEach((ln, i) => doc.text(ln, M, y + i * 10.5));
  y += plines.length * 10.5 + 10;

  band("Experience");
  let yA = y, yB = y;
  const ensureCol = (idx: 0 | 1) => {
    const cur = idx === 0 ? yA : yB;
    if (cur + 60 > PAGE_H - 40) {
      doc.addPage();
      yA = M + 10;
      yB = M + 10;
    }
  };
  const writeJob = (idx: 0 | 1, job: CvData["experience"][number]) => {
    const x = idx === 0 ? M : M + colW2 + 20;
    ensureCol(idx);
    let yy = idx === 0 ? yA : yB;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(40, 42, 48);
    const tlines = wrap(doc, job.title, colW2 - 44);
    tlines.forEach((ln, i) => doc.text(ln, x, yy + i * 10.5));
    yy += tlines.length * 10.5 + 1;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(130, 132, 140);
    doc.text(clean(job.period), x + colW2, yy - 1, { align: "right" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(90, 92, 100);
    doc.text(clean(job.company), x, yy);
    yy += 12;
    job.bullets.forEach((b) => {
      const lines = wrap(doc, b, colW2 - 10);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(140, 142, 148);
      doc.text("•", x, yy);
      doc.setTextColor(80, 82, 90);
      lines.forEach((ln, i) => doc.text(ln, x + 7, yy + i * 9.5));
      yy += lines.length * 9.5 + 2;
    });
    yy += 8;
    if (idx === 0) yA = yy;
    else yB = yy;
  };
  d.experience.forEach((job, i) => writeJob(i % 2 === 0 ? 0 : 1, job));
  y = Math.max(yA, yB) + 4;

  // EDUCATION | SKILL split band
  ensure(70);
  doc.setFillColor(229, 231, 233);
  doc.rect(M, y, colW2, 15, "F");
  doc.rect(M + colW2 + 20, y, colW2, 15, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(90, 95, 102);
  doc.text(clean("Education"), M + 6, y + 10, { charSpace: 1.5 });
  doc.text(clean("Skill"), M + colW2 + 26, y + 10, { charSpace: 1.5 });
  y += 28;

  let yE = y, yS = y;
  d.education.forEach((e) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(40, 42, 48);
    doc.text(clean([e.qualification, e.course].filter(Boolean).join(" — ")), M, yE);
    yE += 11;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(90, 92, 100);
    doc.text(clean(e.institution), M, yE);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(130, 132, 140);
    doc.text(clean(e.period), M + colW2, yE, { align: "right" });
    yE += 20;
  });
  d.skills.forEach((s) => {
    const x = M + colW2 + 20;
    const lines = wrap(doc, s, colW2 - 10);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(140, 142, 148);
    doc.text("•", x, yS);
    doc.setTextColor(80, 82, 90);
    lines.forEach((ln, i) => doc.text(ln, x + 7, yS + i * 10));
    yS += lines.length * 10 + 2;
  });
  y = Math.max(yE, yS) + 8;
  visibleCustomSections(d).forEach((section) => {
    band(section.heading);
    const lines = wrap(doc, section.content, PAGE_W - 2 * M);
    ensure(lines.length * 11 + 8);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(80, 82, 90);
    lines.forEach((ln, i) => doc.text(ln, M, y + i * 11));
    y += lines.length * 11 + 8;
  });
}

function renderClean(doc: jsPDF, d: CvData) {
  let y = M + 8;
  const W = PAGE_W - 2 * M;
  const ensure = (n: number) => {
    if (y + n > PAGE_H - 40) {
      doc.addPage();
      y = M + 12;
    }
  };

  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(25, 28, 34);
  doc.text(clean(d.fullName), M, y);
  y += 14;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(5, 150, 105);
  doc.text(clean(d.title.toUpperCase()), M, y, { charSpace: 1 });
  y += 12;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(120, 122, 130);
  {
    const contactLines = wrap(doc, [d.phone, d.email, d.location].filter(Boolean).join("   •   "), PAGE_W - 2 * M);
    contactLines.forEach((line, index) => doc.text(line, M, y + index * 10));
    y += Math.max(8, contactLines.length * 10);
  }
  doc.setDrawColor(225, 227, 232);
  doc.setLineWidth(0.7);
  doc.line(M, y, PAGE_W - M, y);
  y += 18;

  const section = (t: string) => {
    ensure(32);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(40, 42, 50);
    doc.text(clean(t), M, y, { charSpace: 1.5 });
    doc.setFillColor(5, 150, 105);
    doc.rect(M, y + 4, 22, 1.5, "F");
    y += 17;
  };
  const para = (t: string, size = 9) => {
    const lines = wrap(doc, t, W);
    ensure(lines.length * (size + 2.5) + 6);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(size);
    doc.setTextColor(80, 82, 90);
    lines.forEach((ln, i) => doc.text(ln, M, y + i * (size + 2.5)));
    y += lines.length * (size + 2.5) + 8;
  };
  const bullet = (t: string) => {
    const lines = wrap(doc, t, W - 10);
    ensure(lines.length * 10.5 + 3);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(16, 185, 129);
    doc.text("•", M, y);
    doc.setTextColor(80, 82, 90);
    lines.forEach((ln, i) => doc.text(ln, M + 8, y + i * 10.5));
    y += lines.length * 10.5 + 2;
  };

  section("Profile");
  para(d.profile);
  section("Core Skills");
  d.skills.forEach((s) => bullet(s));
  y += 2;
  section("Work Experience");
  d.experience.forEach((job) => {
    ensure(30);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(30, 32, 40);
    doc.text(clean(job.title), M, y);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(130, 132, 140);
    doc.text(clean(job.period), M + W, y, { align: "right" });
    y += 10;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(110, 112, 120);
    doc.text(clean(job.company), M, y);
    y += 11;
    job.bullets.forEach((b) => bullet(b));
    y += 5;
  });
  section("Education");
  d.education.forEach((e) => {
    ensure(36);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(30, 32, 40);
    doc.text(clean([e.qualification, e.course].filter(Boolean).join(" — ")), M, y);
    y += 10;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(110, 112, 120);
    doc.text(clean(e.institution), M, y);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(130, 132, 140);
    doc.text(clean(e.period), M + W, y, { align: "right" });
    y += 18;
  });
  y += 2;
  section("Certifications");
  d.certifications.forEach((c) => {
    ensure(20);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(40, 42, 50);
    doc.text(clean(c.name), M, y);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(110, 112, 120);
    doc.text(clean(`${c.org}  •  ${c.period}`), M + 10, y);
    y += 13;
  });
  visibleCustomSections(d).forEach((item) => {
    section(item.heading);
    para(item.content);
  });
}

function renderCompact(doc: jsPDF, d: CvData) {
  doc.setFillColor(5, 150, 105);
  doc.rect(0, 0, PAGE_W, 5, "F");
  let y = M + 4;
  const W = PAGE_W - 2 * M;
  const ensure = (n: number) => {
    if (y + n > PAGE_H - 40) {
      doc.addPage();
      doc.setFillColor(5, 150, 105);
      doc.rect(0, 0, PAGE_W, 4, "F");
      y = M + 8;
    }
  };

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16.5);
  doc.setTextColor(20, 24, 30);
  doc.text(clean(d.fullName), M, y);
  y += 11;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(5, 150, 105);
  doc.text(clean(d.title.toUpperCase()), M, y, { charSpace: 1.2 });
  y += 12;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(115, 118, 126);
  {
    const contactLines = wrap(doc, [d.phone, d.email, d.location].filter(Boolean).join("  |  "), PAGE_W - 2 * M);
    contactLines.forEach((line, index) => doc.text(line, M, y + index * 9));
    y += Math.max(6, contactLines.length * 9);
  }
  doc.setDrawColor(230, 231, 235);
  doc.setLineWidth(0.6);
  doc.line(M, y, PAGE_W - M, y);
  y += 13;

  const section = (t: string) => {
    ensure(26);
    doc.setFillColor(5, 150, 105);
    doc.rect(M, y - 3.5, 4, 4, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(35, 38, 45);
    doc.text(clean(t), M + 8, y, { charSpace: 1 });
    y += 11;
  };
  const para = (t: string, size = 8.5) => {
    const lines = wrap(doc, t, W);
    ensure(lines.length * (size + 2) + 4);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(size);
    doc.setTextColor(80, 82, 90);
    lines.forEach((ln, i) => doc.text(ln, M, y + i * (size + 2)));
    y += lines.length * (size + 2) + 6;
  };
  const bullet = (t: string) => {
    const lines = wrap(doc, t, W - 10);
    ensure(lines.length * 9.5 + 2);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(5, 150, 105);
    doc.text("▪", M, y);
    doc.setTextColor(80, 82, 90);
    lines.forEach((ln, i) => doc.text(ln, M + 8, y + i * 9.5));
    y += lines.length * 9.5 + 1.5;
  };

  section("Profile");
  para(d.profile);
  section("Core Skills");
  d.skills.forEach((s) => bullet(s));
  section("Work Experience");
  d.experience.forEach((job) => {
    ensure(28);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(30, 32, 40);
    doc.text(clean(job.title), M, y);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.setTextColor(130, 132, 140);
    doc.text(clean(job.period), M + W, y, { align: "right" });
    y += 9;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(110, 112, 120);
    doc.text(clean(job.company), M, y);
    y += 10;
    job.bullets.forEach((b) => bullet(b));
    y += 4;
  });
  section("Education");
  d.education.forEach((e) => {
    ensure(22);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(30, 32, 40);
    doc.text(clean([e.qualification, e.course].filter(Boolean).join(" — ")), M, y);
    y += 9;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(110, 112, 120);
    doc.text(clean(e.institution), M, y);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.setTextColor(130, 132, 140);
    doc.text(clean(e.period), M + W, y, { align: "right" });
    y += 15;
  });
  section("Certifications");
  d.certifications.forEach((c) => {
    ensure(16);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(40, 42, 50);
    doc.text(clean(c.name), M, y);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(110, 112, 120);
    doc.text(clean(`${c.org}  •  ${c.period}`), M + 10, y);
    y += 12;
  });
  visibleCustomSections(d).forEach((item) => {
    section(item.heading);
    const lines = wrap(doc, item.content, W);
    ensure(lines.length * 11 + 6);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(80, 82, 90);
    lines.forEach((ln, i) => doc.text(ln, M, y + i * 11));
    y += lines.length * 11 + 8;
  });
}

function renderNavySidebar(doc: jsPDF, d: CvData) {
  const NAVY: RGB = [29, 57, 93];
  const GOLD: RGB = [200, 163, 94];
  const SIDE: RGB = [239, 243, 247];
  const MUTED: RGB = [110, 116, 124];
  const BODY: RGB = [47, 51, 58];
  const TITLE: RGB = [197, 212, 230];
  const CONTACT: RGB = [183, 198, 216];

  const contacts = [d.email, d.phone, d.location, d.website].filter(Boolean).flatMap((item) => wrap(doc, item || "", PAGE_W - headerPadX * 2));
  const headerPadX = 40;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  const nameLines = wrap(doc, d.fullName || "Your Name", PAGE_W - headerPadX * 2);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  const titleLines = d.title ? wrap(doc, d.title, PAGE_W - headerPadX * 2) : [];

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  const contactLines: string[] = [];
  if (contacts.length) {
    let current = "";
    contacts.forEach((item) => {
      const next = current ? `${current}    ${item}` : item;
      if (current && doc.getTextWidth(next) > PAGE_W - headerPadX * 2) {
        contactLines.push(current);
        current = item;
      } else {
        current = next;
      }
    });
    if (current) contactLines.push(current);
  }

  const headerH =
    28 +
    nameLines.length * 22 +
    (titleLines.length ? 8 + titleLines.length * 13 : 0) +
    12 +
    (contactLines.length ? 10 + contactLines.length * 11 : 8) +
    16;

  const paintHeader = () => {
    doc.setFillColor(...NAVY);
    doc.rect(0, 0, PAGE_W, headerH, "F");
    let y = 36;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(255, 255, 255);
    nameLines.forEach((ln) => {
      doc.text(ln, headerPadX, y);
      y += 22;
    });
    if (titleLines.length) {
      y += 2;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(11);
      doc.setTextColor(...TITLE);
      titleLines.forEach((ln) => {
        doc.text(ln, headerPadX, y);
        y += 13;
      });
    }
    y += 6;
    doc.setFillColor(...GOLD);
    doc.rect(headerPadX, y, 28, 2.2, "F");
    y += 16;
    if (contactLines.length) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(...CONTACT);
      contactLines.forEach((ln) => {
        doc.text(ln, headerPadX, y);
        y += 11;
      });
    }
  };

  const SIDE_W = 214;
  const LX = 30;
  const LW = SIDE_W - 50;
  const RX = SIDE_W + 20;
  const RW = PAGE_W - RX - 30;

  const paintSidebar = (top: number) => {
    doc.setFillColor(...SIDE);
    doc.rect(0, top, SIDE_W, PAGE_H - top, "F");
  };

  paintHeader();
  paintSidebar(headerH);

  let yL = headerH + 28;
  let yR = headerH + 28;

  const ensureL = (n: number) => {
    if (yL + n > PAGE_H - 36) {
      doc.addPage();
      paintSidebar(0);
      yL = 36;
    }
  };
  const ensureR = (n: number) => {
    if (yR + n > PAGE_H - 36) {
      doc.addPage();
      paintSidebar(0);
      yR = 36;
    }
  };

  const goldRule = (x: number, y: number) => {
    doc.setFillColor(...GOLD);
    doc.rect(x, y, 26, 1.8, "F");
  };

  const headL = (t: string) => {
    ensureL(28);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...NAVY);
    doc.text(clean(t.toUpperCase()), LX, yL, { charSpace: 1.1 });
    yL += 6;
    goldRule(LX, yL);
    yL += 12;
  };
  const headR = (t: string) => {
    ensureR(28);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...NAVY);
    doc.text(clean(t.toUpperCase()), RX, yR, { charSpace: 1.1 });
    yR += 6;
    goldRule(RX, yR);
    yR += 12;
  };
  const textL = (
    t: string,
    o: { bold?: boolean; size?: number; color?: RGB; gap?: number } = {}
  ) => {
    if (!t) return;
    const size = o.size || 8;
    const lines = wrap(doc, t, LW);
    ensureL(lines.length * (size + 2) + 4);
    doc.setFont("helvetica", o.bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(...(o.color || BODY));
    lines.forEach((ln, i) => doc.text(ln, LX, yL + i * (size + 2)));
    yL += lines.length * (size + 2) + (o.gap ?? 3);
  };
  const bulletL = (t: string) => {
    const lines = wrap(doc, t, LW - 10);
    ensureL(lines.length * 11 + 4);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...NAVY);
    doc.text("•", LX, yL);
    doc.setTextColor(...BODY);
    lines.forEach((ln, i) => doc.text(ln, LX + 10, yL + i * 11));
    yL += lines.length * 11 + 3;
  };
  const bulletR = (t: string) => {
    const lines = wrap(doc, t, RW - 12);
    ensureR(lines.length * 11 + 4);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...BODY);
    doc.text("•", RX, yR);
    lines.forEach((ln, i) => doc.text(ln, RX + 10, yR + i * 11));
    yR += lines.length * 11 + 2.5;
  };

  headL("Education");
  d.education.forEach((e) => {
    textL(e.course || e.qualification, { bold: true, size: 9, gap: 1.5 });
    const meta = [e.institution, e.period, e.course ? e.qualification : ""].filter(Boolean).join(" · ");
    if (meta) textL(meta, { size: 7.5, color: MUTED, gap: 8 });
    else yL += 6;
  });
  yL += 4;
  headL("Skills");
  d.skills.forEach((s) => bulletL(s));
  yL += 6;
  headL("Certifications");
  d.certifications.forEach((c) => {
    textL(c.name, { bold: true, size: 8.5, gap: 1 });
    const meta = [c.org, c.period].filter(Boolean).join(" · ");
    if (meta) textL(meta, { size: 7.5, color: MUTED, gap: 7 });
  });

  headR("Profile");
  const profLines = wrap(doc, d.profile, RW);
  ensureR(profLines.length * 12 + 8);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...BODY);
  profLines.forEach((ln, i) => doc.text(ln, RX, yR + i * 12));
  yR += profLines.length * 12 + 10;

  headR("Experience");
  d.experience.forEach((j) => {
    const period = clean(j.period);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    const periodW = period ? doc.getTextWidth(period) + 10 : 0;
    const titleLinesJob = wrap(doc, j.title, Math.max(80, RW - periodW));
    ensureR(titleLinesJob.length * 12 + 28);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(31, 41, 51);
    titleLinesJob.forEach((ln, i) => doc.text(ln, RX, yR + i * 12));
    if (period) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(148, 154, 162);
      doc.text(period, RX + RW, yR, { align: "right" });
    }
    yR += titleLinesJob.length * 12 + 1;
    if (j.company) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(...MUTED);
      const companyLines = wrap(doc, j.company, RW);
      ensureR(companyLines.length * 11 + 6);
      companyLines.forEach((ln, i) => doc.text(ln, RX, yR + i * 11));
      yR += companyLines.length * 11 + 4;
    }
    j.bullets.forEach((b) => bulletR(b));
    yR += 8;
  });
  visibleCustomSections(d).forEach((section) => {
    headR(section.heading);
    const lines = wrap(doc, section.content, RW);
    ensureR(lines.length * 12 + 8);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...BODY);
    lines.forEach((ln, i) => doc.text(ln, RX, yR + i * 12));
    yR += lines.length * 12 + 8;
  });
}

function buildCvDoc(data: CvData, template: CvTemplateId) {
  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  applyPdfFontScale(doc);

  switch (template) {
    case "navysidebar":
      renderNavySidebar(doc, data);
      break;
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
    case "impact":
      renderImpact(doc, data);
      break;
    case "elegant":
      renderElegant(doc, data);
      break;
    case "timeline":
      renderTimeline(doc, data);
      break;
    case "accentsidebar":
      renderAccentSidebar(doc, data);
      break;
    case "rightrail":
      renderRightRail(doc, data);
      break;
  }

  return doc;
}

export function generateCvPdf(data: CvData, template: CvTemplateId) {
  const doc = buildCvDoc(data, template);
  const safe = (data.fullName || "CV").replace(/[^a-zA-Z0-9_\-\s]/g, "").replace(/\s+/g, "_");
  doc.save(`${safe}_CV_${template}.pdf`);
}

export function buildCvPdfBuffer(data: CvData, template: CvTemplateId): Buffer {
  const first = buildCvDoc(data, template);
  const plan = planPageFill({ charCount: cvContentChars(data), kind: "cv", pageCount: first.getNumberOfPages() });
  if (!plan.applied) return Buffer.from(first.output("arraybuffer"));
  const scaled = withPageFillScale(plan, () => buildCvDoc(data, template));
  if (scaled.getNumberOfPages() !== 1) return Buffer.from(first.output("arraybuffer"));
  return Buffer.from(scaled.output("arraybuffer"));
}
