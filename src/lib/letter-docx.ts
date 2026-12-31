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
import { LetterData, LetterTemplateId, letterHeadline, letterParagraphs } from "./letter-templates";
import { splitName } from "./cv-template-helpers";
import { breakLongTokens } from "./text-wrap";
import { letterContentChars, planPageFill, scaleFont, scaleSpacing, withPageFillScaleAsync } from "./page-fill";

const NONE = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const NO_BORDERS = {
  top: NONE,
  bottom: NONE,
  left: NONE,
  right: NONE,
  insideHorizontal: NONE,
  insideVertical: NONE,
};

interface POpts {
  bold?: boolean;
  size?: number;
  color?: string;
  align?: (typeof AlignmentType)[keyof typeof AlignmentType];
  before?: number;
  after?: number;
  charSpacing?: number;
  font?: string;
}

const p = (text: string, o: POpts = {}) =>
  new Paragraph({
    alignment: o.align,
    spacing: { before: scaleSpacing(o.before ?? 0), after: scaleSpacing(o.after ?? 60) },
    children: [
      new TextRun({
        text,
        bold: o.bold,
        size: Math.round(scaleFont(o.size ?? 10) * 2),
        color: o.color ?? "1F2937",
        characterSpacing: o.charSpacing ?? 0,
        font: o.font,
      }),
    ],
  });

function headerParas(
  data: LetterData,
  options: { align?: POpts["align"]; nameSize?: number; nameColor?: string; contactColor?: string; font?: string; upper?: boolean }
): Paragraph[] {
  const name = options.upper === false ? data.fullName : data.fullName.toUpperCase();
  const out = [
    p(name, {
      align: options.align,
      bold: true,
      size: options.nameSize ?? 18,
      color: options.nameColor ?? "1F2937",
      charSpacing: options.align === AlignmentType.CENTER ? 160 : 0,
      font: options.font,
      after: 80,
    }),
  ];
  [data.address, data.phone, data.email]
    .map((line) => line.trim())
    .filter(Boolean)
    .forEach((line) => {
      out.push(
        p(breakLongTokens(line), {
          align: options.align,
          size: 10,
          color: options.contactColor ?? "4B5563",
          font: options.font,
          after: 40,
        })
      );
    });
  return out;
}

function bodyParas(data: LetterData, options: { size?: number; font?: string; color?: string } = {}): Paragraph[] {
  const paragraphs = letterParagraphs(data);
  if (!paragraphs.length) {
    return [p("Generate a document to preview it here.", { size: options.size ?? 11, font: options.font, color: options.color })];
  }
  return paragraphs.map((paragraph) =>
    p(paragraph, { size: options.size ?? 11, font: options.font, color: options.color ?? "334155", after: 160 })
  );
}

function sidebarTable(data: LetterData): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: NO_BORDERS,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 34, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, fill: "F5F6F8" },
            margins: { top: 200, bottom: 200, left: 180, right: 220 },
            children: headerParas(data, { nameSize: 14, nameColor: "44464E", contactColor: "4B5563" }),
          }),
          new TableCell({
            width: { size: 66, type: WidthType.PERCENTAGE },
            margins: { top: 200, bottom: 200, left: 240, right: 160 },
            children: bodyParas(data),
          }),
        ],
      }),
    ],
  });
}

export async function createLetterDocx(data: LetterData, template: LetterTemplateId): Promise<Buffer> {
  const plan = planPageFill({ charCount: letterContentChars(data), kind: "letter" });
  if (plan.applied) {
    return withPageFillScaleAsync(plan, () => createLetterDocxUnscaled(data, template));
  }
  return createLetterDocxUnscaled(data, template);
}

async function createLetterDocxUnscaled(data: LetterData, template: LetterTemplateId): Promise<Buffer> {
  const children: (Paragraph | Table)[] = [];

  switch (template) {
    case "navysidebar":
    case "impact":
    case "elegant":
    case "timeline":
    case "accentsidebar":
    case "rightrail": {
      const { first, last } = splitName(data.fullName);
      const headline = letterHeadline(data);
      children.push(p(template === "impact" || template === "rightrail" || template === "timeline" ? data.fullName.toUpperCase() : `${first} ${last}`.trim(), { bold: true, size: 18, after: 40 }));
      if (data.title) children.push(p(data.title, { size: 10, color: "4B5563", after: 40 }));
      [data.phone, data.email, data.website, data.address].filter((line): line is string => Boolean(line)).forEach((line) => children.push(p(breakLongTokens(line), { size: 9.5, color: "4B5563", after: 30 })));
      if (data.documentType === "cover_letter") children.push(p("31 December 2026", { size: 10, color: "6B7280", before: 80 }));
      if (headline) children.push(p(headline, { bold: true, size: 11, before: 80, after: 120 }));
      children.push(...bodyParas(data));
      break;
    }
    case "sidebar":
      children.push(sidebarTable(data));
      break;
    case "navy":
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          borders: NO_BORDERS,
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  shading: { type: ShadingType.CLEAR, fill: "17304C" },
                  margins: { top: 280, bottom: 280, left: 200, right: 200 },
                  children: headerParas(data, {
                    align: AlignmentType.CENTER,
                    nameSize: 20,
                    nameColor: "FFFFFF",
                    contactColor: "D9B45B",
                  }),
                }),
              ],
            }),
          ],
        })
      );
      children.push(p(" ", { size: 8, after: 80 }));
      children.push(...bodyParas(data));
      break;
    case "serif":
      children.push(
        ...headerParas(data, {
          align: AlignmentType.CENTER,
          nameSize: 22,
          nameColor: "23252B",
          font: "Georgia",
        })
      );
      children.push(
        new Paragraph({
          border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "D1D5DB" } },
          spacing: { after: 240 },
          children: [],
        })
      );
      children.push(...bodyParas(data, { font: "Georgia", size: 11 }));
      break;
    case "banded":
      children.push(...headerParas(data, { align: AlignmentType.CENTER, nameSize: 18, nameColor: "6B7280" }));
      children.push(
        new Paragraph({
          shading: { type: ShadingType.CLEAR, fill: "E7E9EA" },
          spacing: { before: 200, after: 200 },
          children: [new TextRun({ text: " ", size: 8 })],
        })
      );
      children.push(...bodyParas(data));
      break;
    case "clean":
      children.push(...headerParas(data, { nameSize: 18, nameColor: "14161A", upper: false }));
      children.push(
        new Paragraph({
          border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: "059669" } },
          spacing: { before: 80, after: 200 },
          children: [],
        })
      );
      children.push(...bodyParas(data));
      break;
    case "compact":
      children.push(
        new Paragraph({
          border: { top: { style: BorderStyle.SINGLE, size: 24, color: "059669", space: 4 } },
          spacing: { after: 40 },
          children: [new TextRun({ text: data.fullName, bold: true, size: 32, color: "14161A" })],
        })
      );
      [data.address, data.phone, data.email]
        .map((line) => line.trim())
        .filter(Boolean)
        .forEach((line) => children.push(p(line, { size: 9.5, color: "4B5563", after: 40 })));
      children.push(
        new Paragraph({
          border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "E5E7EB" } },
          spacing: { before: 80, after: 160 },
          children: [],
        })
      );
      children.push(...bodyParas(data, { size: 10.5 }));
      break;
  }

  const kind =
    data.documentType === "cover_letter"
      ? "Cover Letter"
      : data.documentType === "statement_of_purpose"
        ? "Statement of Purpose"
        : data.documentType === "supporting_statement"
          ? "Supporting Statement"
          : "Personal Statement";
  const doc = new Document({
    creator: data.fullName || kind,
    title: `${data.fullName} - ${kind} (${template})`,
    description: `${data.fullName || kind} ${kind}`,
    sections: [
      {
        properties: {
          page: { margin: { top: 720, right: 720, bottom: 720, left: 720 } },
        },
        children,
      },
    ],
  });

  const { Packer } = await import("docx");
  return Packer.toBuffer(doc);
}
