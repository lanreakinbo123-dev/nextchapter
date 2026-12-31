import { getUploadMaxBytes } from "@/lib/config";

export type ParseFailureCode =
  | "missing_file"
  | "too_large"
  | "unsupported_type"
  | "content_mismatch"
  | "password_protected"
  | "corrupted"
  | "image_only"
  | "empty";

export class DocumentParseError extends Error {
  code: ParseFailureCode;
  status: number;
  constructor(message: string, code: ParseFailureCode, status = 400) {
    super(message);
    this.name = "DocumentParseError";
    this.code = code;
    this.status = status;
  }
}

export type ParsedDocument = {
  filename: string;
  extension: "pdf" | "docx";
  text: string;
  charCount: number;
};

function extensionOf(filename: string): string {
  const parts = filename.toLowerCase().split(".");
  return parts.length > 1 ? parts.pop() || "" : "";
}

function looksLikePdf(buffer: Buffer): boolean {
  return buffer.subarray(0, 5).toString("latin1") === "%PDF-";
}

function looksLikeZip(buffer: Buffer): boolean {
  return buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b;
}

function pdfLooksEncrypted(buffer: Buffer): boolean {
  const sample = buffer.subarray(0, Math.min(buffer.length, 200_000)).toString("latin1");
  return /\/Encrypt[\s\/]/.test(sample);
}

function normalizeExtractedText(text: string): string {
  return (text || "")
    .replace(/\u0000/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function extractPdfText(buffer: Buffer): Promise<string> {
  if (pdfLooksEncrypted(buffer)) {
    throw new DocumentParseError(
      "This PDF is password-protected. Remove the password and upload an unlocked copy.",
      "password_protected"
    );
  }
  try {
    const { extractText } = await import("unpdf");
    const result = await extractText(new Uint8Array(buffer), { mergePages: true });
    const text = Array.isArray(result.text) ? result.text.join("\n") : String(result.text || "");
    return normalizeExtractedText(text);
  } catch (err) {
    const message = err instanceof Error ? err.message.toLowerCase() : "";
    if (message.includes("password") || message.includes("encrypted")) {
      throw new DocumentParseError(
        "This PDF is password-protected. Remove the password and upload an unlocked copy.",
        "password_protected"
      );
    }
    throw new DocumentParseError("This PDF could not be read. It may be corrupted or incomplete.", "corrupted");
  }
}

async function extractDocxText(buffer: Buffer): Promise<string> {
  try {
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ buffer });
    return normalizeExtractedText(result.value || "");
  } catch {
    throw new DocumentParseError("This Word file could not be read. It may be corrupted or not a real .docx file.", "corrupted");
  }
}

export async function parseUploadedDocument(file: { name: string; type?: string; buffer: Buffer }): Promise<ParsedDocument> {
  const maxBytes = getUploadMaxBytes();
  if (!file?.buffer?.length) {
    throw new DocumentParseError("Choose a PDF or Word (.docx) file to upload.", "missing_file");
  }
  if (file.buffer.length > maxBytes) {
    throw new DocumentParseError(`This file is larger than the ${Math.round(maxBytes / (1024 * 1024))} MB limit.`, "too_large");
  }

  const extension = extensionOf(file.name || "");
  if (extension !== "pdf" && extension !== "docx") {
    throw new DocumentParseError("Upload a PDF or Word (.docx) file. Other formats are not supported.", "unsupported_type");
  }

  if (extension === "pdf" && !looksLikePdf(file.buffer)) {
    throw new DocumentParseError("The file extension says PDF, but the contents are not a PDF.", "content_mismatch");
  }
  if (extension === "docx" && !looksLikeZip(file.buffer)) {
    throw new DocumentParseError("The file extension says Word, but the contents are not a .docx file.", "content_mismatch");
  }

  const text = extension === "pdf" ? await extractPdfText(file.buffer) : await extractDocxText(file.buffer);
  if (!text) {
    throw new DocumentParseError("No readable text was found in this file.", "empty");
  }
  if (extension === "pdf" && text.replace(/\s+/g, "").length < 40) {
    throw new DocumentParseError(
      "This PDF looks image-only or scanned, so the text could not be read. Upload a text-based PDF or a Word file.",
      "image_only"
    );
  }

  return {
    filename: file.name,
    extension,
    text,
    charCount: text.length,
  };
}

export async function fileFromFormData(form: FormData, field = "file"): Promise<{ name: string; type: string; buffer: Buffer }> {
  const value = form.get(field);
  if (!value || typeof value === "string") {
    throw new DocumentParseError("Choose a PDF or Word (.docx) file to upload.", "missing_file");
  }
  const blob = value as File;
  const buffer = Buffer.from(await blob.arrayBuffer());
  return { name: blob.name || "upload", type: blob.type || "", buffer };
}
