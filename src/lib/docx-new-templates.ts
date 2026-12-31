import {
  AlignmentType,
  BorderStyle,
  Document,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { type CvData, type CvTemplateId } from "./cv-templates";
import {
  achievementItems,
  findCustomSection,
  headlineSpecialisms,
  languageRows,
  leftoverCustomSections,
  referenceBlocks,
  splitName,
} from "./cv-template-helpers";
import { scaleFont, scaleSpacing } from "./page-fill";
import { breakLongTokens } from "./text-wrap";

const NONE = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const NO_BORDERS = { top: NONE, bottom: NONE, left: NONE, right: NONE, insideHorizontal: NONE, insideVertical: NONE };

function p(text: string, o: { bold?: boolean; size?: number; color?: string; after?: number; align?: (typeof AlignmentType)[keyof typeof AlignmentType]; italics?: boolean } = {}) {
  return new Paragraph({
    alignment: o.align,
    spacing: { after: scaleSpacing(o.after ?? 60) },
    children: [new TextRun({ text, bold: o.bold, italics: o.italics, size: Math.round(scaleFont(o.size ?? 10) * 2), color: o.color ?? "1F2937" })],
  });
}

function heading(text: string) {
  return p(text.toUpperCase(), { bold: true, size: 10, after: 80 });
}

function bullets(items: string[]) {
  return items.map((item) => p(`• ${item}`, { size: 9.5, after: 40 }));
}

function twoCol(left: Paragraph[], right: Paragraph[], leftPct: number, leftFill?: string) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: NO_BORDERS,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: leftPct, type: WidthType.PERCENTAGE },
            shading: leftFill ? { type: ShadingType.CLEAR, fill: leftFill } : undefined,
            margins: { top: 80, bottom: 80, left: 80, right: 200 },
            children: left.length ? left : [p(" ")],
          }),
          new TableCell({
            width: { size: 100 - leftPct, type: WidthType.PERCENTAGE },
            margins: { top: 80, bottom: 80, left: 200, right: 80 },
            children: right.length ? right : [p(" ")],
          }),
        ],
      }),
    ],
  });
}

function experienceParas(data: CvData) {
  return data.experience.flatMap((job) => [
    p(job.title, { bold: true, size: 11, after: 20 }),
    p([job.company, job.period].filter(Boolean).join("  ·  "), { size: 9, color: "4B5563", after: 40 }),
    ...bullets(job.bullets),
  ]);
}

function educationParas(data: CvData) {
  return data.education.map((item) => p(`${item.course}, ${item.institution} (${item.period})`, { size: 9.5 }));
}

function certParas(data: CvData) {
  return data.certifications.map((item) => p(`${item.name}, ${item.org}`, { size: 9.5 }));
}

export async function createNewCvDocx(data: CvData, template: CvTemplateId): Promise<Buffer> {
  const { first, last } = splitName(data.fullName);
  const children: (Paragraph | Table)[] = [];
  const contact = [data.phone, data.email, data.website, data.location].filter(Boolean).map((line) => breakLongTokens(line || "")).join("   ");

  if (template === "impact") {
    children.push(p(data.fullName.toUpperCase(), { bold: true, size: 20, after: 40 }));
    children.push(p(headlineSpecialisms(data), { bold: true, size: 10, color: "2563EB", after: 40 }));
    children.push(p(contact, { size: 9, color: "4B5563", after: 160 }));
    const left = [heading("Summary"), p(data.profile, { size: 9.5 }), heading("Experience"), ...experienceParas(data)];
    const right = [
      heading("Key Achievements"),
      ...achievementItems(data).flatMap((item) => [p(item.title, { bold: true, size: 9.5 }), ...(item.detail ? [p(item.detail, { size: 9 })] : [])]),
      heading("Skills"),
      p(data.skills.join("  ·  "), { size: 9.5 }),
      heading("Education"),
      ...educationParas(data),
      heading("Training / Courses"),
      ...certParas(data),
      ...(languageRows(data).length ? [heading("Languages"), ...languageRows(data).map((item) => p(`${item.name} — ${item.level}`, { size: 9.5 }))] : []),
      ...leftoverCustomSections(data, ["Languages", "Language", "Awards", "Award", "Achievement", "Achievements"]).flatMap((section) => [heading(section.heading), p(section.content, { size: 9.5 })]),
    ];
    children.push(twoCol(left, right, 60));
  } else if (template === "elegant") {
    children.push(p(`${first} ${last}`.toUpperCase(), { bold: true, size: 18, align: AlignmentType.CENTER, after: 40 }));
    children.push(p(data.title.toUpperCase(), { size: 9, color: "6B7280", align: AlignmentType.CENTER, after: 80 }));
    const left = [
      heading("Contact"),
      ...[data.phone, data.email, data.website, data.location].filter(Boolean).map((line) => p(line, { size: 9 })),
      heading("Education"),
      ...educationParas(data),
      heading("Skills"),
      ...data.skills.map((skill) => p(skill, { size: 9 })),
      heading("Certifications"),
      ...certParas(data),
    ];
    const right = [
      heading("Profile"),
      p(data.profile, { size: 9.5 }),
      heading("Work Experience"),
      ...experienceParas(data),
      ...leftoverCustomSections(data, []).flatMap((section) => [heading(section.heading), p(section.content, { size: 9.5 })]),
    ];
    children.push(twoCol(left, right, 30, "F7F3EC"));
  } else if (template === "timeline") {
    children.push(p(first.toUpperCase(), { bold: true, size: 20, after: 0 }));
    children.push(p((last || first).toUpperCase(), { bold: true, size: 20, after: 40 }));
    children.push(p(data.title.toUpperCase(), { size: 9, color: "6B7280", after: 40 }));
    children.push(p(contact, { size: 9, color: "4B5563", after: 160 }));
    children.push(heading("About Me"), p(data.profile, { size: 9.5 }), heading("Experience"), ...experienceParas(data));
    children.push(heading("Education"), ...educationParas(data), heading("Expertise"), p(data.skills.join("  ·  "), { size: 9.5 }));
    const awards = findCustomSection(data, ["Awards", "Award", "Achievement", "Achievements"]);
    if (awards || data.certifications.length) {
      children.push(heading("Achievement"));
      if (awards) children.push(p(awards.content, { size: 9.5 }));
      children.push(...certParas(data));
    }
    const references = referenceBlocks(data);
    if (references.length) children.push(heading("Reference"), ...references.map((block) => p(block, { size: 9.5 })));
    leftoverCustomSections(data, ["Awards", "Award", "Achievement", "Achievements", "References", "Reference", "Referees"]).forEach((section) => {
      children.push(heading(section.heading), p(section.content, { size: 9.5 }));
    });
  } else if (template === "accentsidebar") {
    const languages = languageRows(data);
    const awards = findCustomSection(data, ["Awards", "Award"]);
    const left = [
      p(first, { size: 16, after: 0 }),
      p(last || first, { bold: true, size: 16, after: 40 }),
      p(data.title.toUpperCase(), { size: 8.5, color: "6B7280", after: 80 }),
      heading("Profile"),
      p(`Name: ${data.fullName}`, { size: 9 }),
      ...(languages.length ? [p(`Languages: ${languages.map((item) => item.name).join(", ")}`, { size: 9 })] : []),
      heading("Contact"),
      ...[data.phone, data.email, data.website, data.location].filter(Boolean).map((line) => p(line, { size: 9 })),
      heading("Skills"),
      ...data.skills.map((skill) => p(`• ${skill}`, { size: 9 })),
      heading("Certifications"),
      ...certParas(data),
      ...(awards ? [heading("Awards"), p(awards.content, { size: 9, color: "FFFFFF" })] : []),
    ];
    const right = [
      heading("About Me"),
      p(data.profile, { size: 9.5 }),
      heading("Work Experience"),
      ...experienceParas(data),
      heading("Education"),
      ...educationParas(data),
      ...(referenceBlocks(data).length ? [heading("Reference"), ...referenceBlocks(data).map((block) => p(block, { size: 9 }))] : []),
      ...leftoverCustomSections(data, ["Languages", "Language", "Awards", "Award", "References", "Reference", "Referees"]).flatMap((section) => [heading(section.heading), p(section.content, { size: 9.5 })]),
    ];
    children.push(twoCol(left, right, 32, "F3F4F6"));
  } else {
    children.push(p(first.toUpperCase(), { bold: true, size: 22, after: 0 }));
    children.push(p((last || first).toUpperCase(), { bold: true, size: 22, after: 40 }));
    children.push(p(data.title, { size: 10, color: "4B5563", after: 160 }));
    const left = [heading("Profile"), p(data.profile, { size: 9.5 }), heading("Experience"), ...experienceParas(data)];
    leftoverCustomSections(data, ["References", "Reference", "Referees"]).forEach((section) => {
      left.push(heading(section.heading), p(section.content, { size: 9.5 }));
    });
    const right = [
      heading("Address"),
      p(data.location, { size: 9 }),
      heading("Phone"),
      p(data.phone, { size: 9 }),
      heading("E-mail"),
      p(data.email, { size: 9 }),
      heading("Education"),
      ...educationParas(data),
      heading("Expertise"),
      ...data.skills.map((skill) => p(`• ${skill}`, { size: 9 })),
      heading("Certifications"),
      ...certParas(data),
      ...(referenceBlocks(data).length ? [heading("References"), ...referenceBlocks(data).map((block) => p(block, { size: 9 }))] : []),
    ];
    children.push(twoCol(left, right, 70, "F3F4F6"));
    if (data.website) children.push(p([data.website, data.email].filter(Boolean).join("  |  "), { size: 8.5, align: AlignmentType.CENTER }));
  }

  const doc = new Document({
    creator: data.fullName || "CV",
    title: `${data.fullName} - CV (${template})`,
    sections: [{ properties: { page: { margin: { top: 720, right: 720, bottom: 720, left: 720 } } }, children }],
  });
  const { Packer } = await import("docx");
  return Packer.toBuffer(doc);
}
