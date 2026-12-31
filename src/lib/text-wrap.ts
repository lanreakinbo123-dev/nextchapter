/** Insert break opportunities so long emails and URLs can wrap inside narrow columns. */
export function breakLongTokens(text: string): string {
  return (text || "").replace(/[^\s]{16,}/g, (token) => token.replace(/([/@._?=&%-])/g, "$1\u200b"));
}

export function wrapPdfText(doc: { splitTextToSize: (text: string, width: number) => string[] }, text: string, width: number): string[] {
  return doc.splitTextToSize(breakLongTokens(text), width) as string[];
}
