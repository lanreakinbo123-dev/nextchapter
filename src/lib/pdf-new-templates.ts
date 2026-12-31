import type { jsPDF } from "jspdf";
import { type CvData } from "./cv-templates";
import {
  achievementItems,
  findCustomSection,
  headlineSpecialisms,
  languageRows,
  leftoverCustomSections,
  referenceBlocks,
  splitName,
} from "./cv-template-helpers";
import { wrapPdfText } from "./text-wrap";

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const M = 40;
const clean = (t: string) => (t || "").replace(/₦/g, "NGN").replace(/→/g, "->");

function wrap(doc: jsPDF, text: string, width: number): string[] {
  return wrapPdfText(doc, clean(text), width);
}

function hex(colour: string): [number, number, number] {
  const value = colour.replace("#", "");
  return [parseInt(value.slice(0, 2), 16), parseInt(value.slice(2, 4), 16), parseInt(value.slice(4, 6), 16)];
}

function contactLine(d: CvData): string {
  return [d.phone, d.email, d.website, d.location].filter(Boolean).join("   ");
}

export function renderImpact(doc: jsPDF, d: CvData, accent = "#2563EB") {
  const [ar, ag, ab] = hex(accent);
  let y = 46;
  const leftX = M;
  const leftW = 300;
  const rightX = 360;
  const rightW = PAGE_W - rightX - M;

  const ensure = (need: number) => {
    if (y + need > PAGE_H - 40) {
      doc.addPage();
      y = 46;
    }
  };

  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(20, 22, 28);
  doc.text(clean(d.fullName.toUpperCase()), leftX, y);
  y += 16;
  doc.setFontSize(10);
  doc.setTextColor(ar, ag, ab);
  doc.text(clean(headlineSpecialisms(d)), leftX, y);
  y += 13;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(80, 84, 92);
  {
    const contactLines = wrap(doc, contactLine(d), PAGE_W - 2 * M);
    contactLines.forEach((line, index) => doc.text(line, leftX, y + index * 10));
    y += Math.max(18, contactLines.length * 10 + 8);
  }

  const head = (label: string, x: number, width: number) => {
    ensure(22);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(20, 22, 28);
    doc.text(clean(label.toUpperCase()), x, y);
    doc.setDrawColor(20, 22, 28);
    doc.setLineWidth(1.4);
    doc.line(x, y + 3, x + width, y + 3);
    y += 14;
  };
  const para = (text: string, x: number, width: number) => {
    const lines = wrap(doc, text, width);
    ensure(lines.length * 11 + 6);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(55, 58, 66);
    lines.forEach((line, i) => doc.text(line, x, y + i * 11));
    y += lines.length * 11 + 6;
  };

  const startY = y;
  head("Summary", leftX, leftW);
  para(d.profile, leftX, leftW);
  head("Experience", leftX, leftW);
  d.experience.forEach((job, index) => {
    if (index) {
      doc.setDrawColor(180, 184, 190);
      doc.setLineDashPattern([1.5, 1.5], 0);
      doc.line(leftX, y - 4, leftX + leftW, y - 4);
      doc.setLineDashPattern([], 0);
    }
    ensure(28);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(20, 22, 28);
    doc.text(clean(job.title), leftX, y);
    y += 11;
    doc.setTextColor(ar, ag, ab);
    doc.setFontSize(9);
    doc.text(clean(job.company), leftX, y);
    y += 10;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(110, 114, 122);
    doc.text(clean([job.period, d.location].filter(Boolean).join("   ")), leftX, y);
    y += 11;
    job.bullets.forEach((bullet) => para(`• ${bullet}`, leftX, leftW));
  });
  const leftEnd = y;

  y = startY;
  const achievements = achievementItems(d);
  if (achievements.length) {
    head("Key Achievements", rightX, rightW);
    achievements.forEach((item) => {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(20, 22, 28);
      ensure(12);
      doc.text(clean(item.title), rightX, y);
      y += 11;
      if (item.detail) para(item.detail, rightX, rightW);
    });
  }
  head("Skills", rightX, rightW);
  para(d.skills.join("  ·  "), rightX, rightW);
  head("Education", rightX, rightW);
  d.education.forEach((item) => para(`${item.course}, ${item.institution} (${item.period})`, rightX, rightW));
  head("Training / Courses", rightX, rightW);
  d.certifications.forEach((item) => para(`${item.name}, ${item.org}`, rightX, rightW));
  const languages = languageRows(d);
  if (languages.length) {
    head("Languages", rightX, rightW);
    languages.forEach((item) => para(`${item.name} — ${item.level}`, rightX, rightW));
  }
  leftoverCustomSections(d, ["Languages", "Language", "Awards", "Award", "Achievement", "Achievements"]).forEach((section) => {
    head(section.heading, rightX, rightW);
    para(section.content, rightX, rightW);
  });
  y = Math.max(leftEnd, y);
}

export function renderElegant(doc: jsPDF, d: CvData, accent = "#B08D57") {
  const [ar, ag, ab] = hex(accent);
  const { first, last } = splitName(d.fullName);
  doc.setFillColor(247, 243, 236);
  doc.rect(0, 0, PAGE_W, PAGE_H, "F");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(16);
  doc.setTextColor(40, 42, 48);
  doc.text(clean(`${first}  ${last}`.toUpperCase()), PAGE_W / 2, 48, { align: "center", charSpace: 2.4 });
  doc.setFontSize(9);
  doc.setTextColor(110, 112, 120);
  doc.text(clean(d.title.toUpperCase()), PAGE_W / 2, 64, { align: "center", charSpace: 1.8 });
  doc.setDrawColor(ar, ag, ab);
  doc.setLineWidth(0.8);
  doc.line(M, 74, PAGE_W - M, 74);

  const leftX = M;
  const leftW = 150;
  const rightX = 210;
  const rightW = PAGE_W - rightX - M;
  let yL = 96;
  let yR = 96;
  doc.setDrawColor(190, 190, 196);
  doc.line(198, 88, 198, PAGE_H - 36);

  const write = (text: string, x: number, width: number, y: number, size = 8.5) => {
    const lines = wrap(doc, text, width);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(size);
    doc.setTextColor(55, 58, 66);
    lines.forEach((line, i) => doc.text(line, x, y + i * 11));
    return y + lines.length * 11 + 6;
  };
  const label = (text: string, x: number, y: number) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(40, 42, 48);
    doc.text(clean(text.toUpperCase()), x, y, { charSpace: 1.2 });
    return y + 14;
  };

  yL = label("Contact", leftX, yL);
  [d.phone, d.email, d.website, d.location].filter(Boolean).forEach((line) => {
    yL = write(line, leftX, leftW, yL, 8);
  });
  yL += 6;
  yL = label("Education", leftX, yL);
  d.education.forEach((item) => {
    yL = write(`${item.course}, ${item.institution}`, leftX, leftW, yL, 8);
  });
  yL = label("Skills", leftX, yL);
  d.skills.forEach((skill) => {
    yL = write(skill, leftX, leftW, yL, 8);
  });
  if (d.certifications.length) {
    yL = label("Certifications", leftX, yL);
    d.certifications.forEach((item) => {
      yL = write(item.name, leftX, leftW, yL, 8);
    });
  }

  yR = label("Profile", rightX, yR);
  yR = write(d.profile, rightX, rightW, yR);
  yR = label("Work Experience", rightX, yR);
  d.experience.forEach((job) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(30, 32, 38);
    doc.text(clean(job.title.toUpperCase()), rightX, yR);
    yR += 11;
    yR = write([job.company, d.location, job.period].filter(Boolean).join(" | "), rightX, rightW, yR, 8);
    job.bullets.forEach((bullet) => {
      yR = write(`• ${bullet}`, rightX, rightW, yR);
    });
  });
  leftoverCustomSections(d, []).forEach((section) => {
    yR = label(section.heading, rightX, yR);
    yR = write(section.content, rightX, rightW, yR);
  });
}

export function renderTimeline(doc: jsPDF, d: CvData, accent = "#1F2937") {
  const [ar, ag, ab] = hex(accent);
  const { first, last } = splitName(d.fullName);
  doc.setFillColor(243, 244, 246);
  doc.rect(0, 0, PAGE_W, PAGE_H, "F");
  let y = 48;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(20, 22, 28);
  doc.text(clean(first.toUpperCase()), M, y);
  doc.text(clean((last || first).toUpperCase()), M, y + 20);
  doc.setFontSize(8);
  doc.setTextColor(100, 104, 112);
  doc.text(clean(d.title.toUpperCase()), M, y + 34);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  {
    const contactLines = wrap(doc, contactLine(d), 220);
    contactLines.forEach((line, index) => doc.text(line, PAGE_W - M, y + index * 10, { align: "right" }));
    y += Math.max(50, 34 + contactLines.length * 10 + 6);
  }

  const rule = () => {
    doc.setDrawColor(190, 194, 200);
    doc.setLineWidth(0.6);
    doc.line(M, y, PAGE_W - M, y);
    doc.setDrawColor(ar, ag, ab);
    doc.setLineWidth(2);
    doc.line(M, y, M + 36, y);
    y += 16;
  };
  const section = (title: string) => {
    rule();
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(20, 22, 28);
    doc.text(clean(title.toUpperCase()), M, y);
    y += 14;
  };
  const para = (text: string, x = M, width = PAGE_W - 2 * M) => {
    const lines = wrap(doc, text, width);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(55, 58, 66);
    lines.forEach((line, i) => doc.text(line, x, y + i * 11));
    y += lines.length * 11 + 6;
  };

  section("About Me");
  para(d.profile);
  section("Experience");
  d.experience.forEach((job) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(70, 74, 82);
    doc.text(clean(job.period.replace("—", "–")), M, y);
    doc.setFontSize(9.5);
    doc.setTextColor(20, 22, 28);
    doc.text(clean(job.title.toUpperCase()), M + 120, y);
    y += 11;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(90, 94, 102);
    doc.text(clean(job.company), M + 120, y);
    y += 12;
    job.bullets.forEach((bullet) => para(`• ${bullet}`, M + 120, PAGE_W - M - 120 - M));
  });
  section("Education");
  d.education.forEach((item) => para(`${item.period}    ${item.course}, ${item.institution}`));
  section("Expertise");
  para(d.skills.join("   ·   "));
  const awards = findCustomSection(d, ["Awards", "Award", "Achievement", "Achievements"]);
  if (awards || d.certifications.length) {
    section("Achievement");
    if (awards) para(awards.content);
    d.certifications.forEach((item) => para(`${item.name}, ${item.org}`));
  }
  const references = referenceBlocks(d);
  if (references.length) {
    section("Reference");
    references.forEach((block) => para(block));
  }
  leftoverCustomSections(d, ["Awards", "Award", "Achievement", "Achievements", "References", "Reference", "Referees"]).forEach((sectionItem) => {
    section(sectionItem.heading);
    para(sectionItem.content);
  });
}

export function renderAccentSidebar(doc: jsPDF, d: CvData, accent = "#C8A35E") {
  const [ar, ag, ab] = hex(accent);
  const { first, last } = splitName(d.fullName);
  const sideW = 180;
  doc.setFillColor(243, 244, 246);
  doc.rect(0, 0, sideW, PAGE_H, "F");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(16);
  doc.setTextColor(30, 32, 38);
  doc.text(clean(first), 18, 48);
  doc.setFont("helvetica", "bold");
  doc.text(clean(last || first), 18, 66);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(100, 104, 112);
  doc.text(clean(d.title.toUpperCase()), 18, 80);
  doc.setDrawColor(ar, ag, ab);
  doc.setLineWidth(1.2);
  doc.line(18, 88, 70, 88);

  let yL = 108;
  const sideHead = (title: string) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(30, 32, 38);
    doc.text(clean(title.toUpperCase()), 18, yL);
    yL += 12;
  };
  const sideText = (text: string) => {
    const lines = wrap(doc, text, sideW - 36);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(55, 58, 66);
    lines.forEach((line, i) => doc.text(line, 18, yL + i * 10));
    yL += lines.length * 10 + 4;
  };
  sideHead("Profile");
  sideText(`Name: ${d.fullName}`);
  const languages = languageRows(d);
  if (languages.length) sideText(`Languages: ${languages.map((item) => item.name).join(", ")}`);
  sideHead("Contact");
  [d.phone, d.email, d.website, d.location].filter(Boolean).forEach(sideText);
  sideHead("Skills");
  d.skills.forEach((skill) => sideText(`• ${skill}`));
  if (d.certifications.length) {
    sideHead("Certifications");
    d.certifications.forEach((item) => sideText(item.name));
  }
  const awards = findCustomSection(d, ["Awards", "Award"]);
  if (awards) {
    doc.setFillColor(43, 47, 54);
    doc.rect(0, PAGE_H - 90, sideW, 90, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text("AWARDS", 18, PAGE_H - 70);
    doc.setFont("helvetica", "normal");
    wrap(doc, awards.content, sideW - 36).forEach((line, i) => doc.text(line, 18, PAGE_H - 56 + i * 10));
  }

  let y = 48;
  const rightX = sideW + 18;
  const rightW = PAGE_W - rightX - M;
  const head = (title: string) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(30, 32, 38);
    doc.text(clean(title.toUpperCase()), rightX, y);
    y += 14;
  };
  const para = (text: string) => {
    const lines = wrap(doc, text, rightW);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(55, 58, 66);
    lines.forEach((line, i) => doc.text(line, rightX, y + i * 11));
    y += lines.length * 11 + 6;
  };
  head("About Me");
  para(d.profile);
  head("Work Experience");
  d.experience.forEach((job) => {
    doc.setFillColor(ar, ag, ab);
    doc.rect(rightX - 8, y - 7, 4, 8, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(20, 22, 28);
    doc.text(clean(job.title.toUpperCase()), rightX, y);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(110, 114, 122);
    doc.text(clean(job.period), PAGE_W - M, y, { align: "right" });
    y += 11;
    para(`${job.company}${d.location ? `, ${d.location}` : ""}`);
    job.bullets.forEach((bullet) => para(`• ${bullet}`));
  });
  head("Education");
  d.education.forEach((item) => para(`${item.course}, ${item.institution} (${item.period})`));
  const references = referenceBlocks(d);
  if (references.length) {
    head("Reference");
    references.forEach((block) => para(block));
  }
  leftoverCustomSections(d, ["Languages", "Language", "Awards", "Award", "References", "Reference", "Referees"]).forEach((section) => {
    head(section.heading);
    para(section.content);
  });
}

export function renderRightRail(doc: jsPDF, d: CvData) {
  const { first, last } = splitName(d.fullName);
  doc.setFillColor(243, 244, 246);
  doc.rect(0, 0, PAGE_W, PAGE_H, "F");
  const railX = 400;
  doc.setDrawColor(30, 32, 38);
  doc.setLineWidth(0.8);
  doc.line(railX, 28, railX, PAGE_H - 28);
  doc.setFillColor(17, 17, 20);
  doc.rect(railX - 8, 36, 16, 54, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(20, 22, 28);
  doc.text(clean(first.toUpperCase()), M, 52);
  doc.text(clean((last || first).toUpperCase()), M, 74);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(80, 84, 92);
  doc.text(clean(d.title), M, 90);

  let y = 116;
  const leftW = railX - M - 16;
  const head = (title: string) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(20, 22, 28);
    doc.text(clean(title.toUpperCase()), M, y);
    y += 14;
  };
  const para = (text: string, x = M, width = leftW) => {
    const lines = wrap(doc, text, width);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(55, 58, 66);
    lines.forEach((line, i) => doc.text(line, x, y + i * 11));
    y += lines.length * 11 + 6;
  };
  head("Profile");
  para(d.profile);
  head("Experience");
  d.experience.forEach((job, index) => {
    if (index) {
      doc.setDrawColor(190, 194, 200);
      doc.line(M, y - 4, M + leftW, y - 4);
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(20, 22, 28);
    doc.text(clean(job.title.toUpperCase()), M, y);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(clean(job.period), M + leftW, y, { align: "right" });
    y += 11;
    para([job.company, d.location].filter(Boolean).join(" / "));
    job.bullets.forEach((bullet) => para(`• ${bullet}`));
  });
  leftoverCustomSections(d, ["References", "Reference", "Referees"]).forEach((section) => {
    head(section.heading);
    para(section.content);
  });

  let yR = 48;
  const rx = railX + 16;
  const rw = PAGE_W - rx - 24;
  const rail = (label: string, value: string) => {
    if (!value) return;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(20, 22, 28);
    doc.text(label, rx, yR);
    yR += 10;
    wrap(doc, value, rw).forEach((line) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(55, 58, 66);
      doc.text(line, rx, yR);
      yR += 10;
    });
    yR += 6;
  };
  rail("ADDRESS", d.location);
  rail("PHONE", d.phone);
  rail("E-MAIL", d.email);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(20, 22, 28);
  doc.text("EDUCATION", rx, yR);
  yR += 12;
  d.education.forEach((item) => {
    wrap(doc, `${item.course}, ${item.institution}`, rw).forEach((line) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.text(line, rx, yR);
      yR += 10;
    });
    yR += 4;
  });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("EXPERTISE", rx, yR);
  yR += 12;
  d.skills.forEach((skill) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(`• ${clean(skill)}`, rx, yR);
    yR += 11;
  });
  if (d.certifications.length) {
    yR += 6;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text("CERTIFICATIONS", rx, yR);
    yR += 12;
    d.certifications.forEach((item) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.text(clean(item.name), rx, yR);
      yR += 11;
    });
  }
  const references = referenceBlocks(d);
  if (references.length) {
    yR += 6;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text("REFERENCES", rx, yR);
    yR += 12;
    references.forEach((block) => {
      wrap(doc, block, rw).forEach((line) => {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.text(line, rx, yR);
        yR += 10;
      });
    });
  }
  if (d.website || d.email) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(80, 84, 92);
    wrap(doc, [d.website, d.email].filter(Boolean).join("  |  "), PAGE_W - 2 * M).forEach((line, index) => {
      doc.text(line, PAGE_W / 2, PAGE_H - 28 + index * 10, { align: "center" });
    });
  }
}
