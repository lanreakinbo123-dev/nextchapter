import type { Metadata } from "next";
import { notFound } from "next/navigation";
import BuilderWizard from "@/components/builder/BuilderWizard";
import { documentFromSlug } from "@/lib/builder-flow";
import { PAGE_SEO, isPaymentReturn, pageMetadata } from "@/lib/seo";

const BUILD_SEO = {
  cv: PAGE_SEO.cv,
  "cover-letter": PAGE_SEO.coverLetter,
  "personal-statement": PAGE_SEO.personalStatement,
  "statement-of-purpose": PAGE_SEO.statementOfPurpose,
} as const;

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ document: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const { document } = await params;
  const seo = BUILD_SEO[document as keyof typeof BUILD_SEO];
  if (!seo) return { robots: { index: false, follow: false } };
  const query = await searchParams;
  return pageMetadata({
    ...seo,
    index: !isPaymentReturn(query),
  });
}

const BUILD_H1 = {
  cv: "CV Builder",
  "cover-letter": "Cover Letter Builder",
  "personal-statement": "Personal Statement Builder",
  "statement-of-purpose": "Statement of Purpose Builder",
} as const;

export default async function BuildDocumentPage({ params }: { params: Promise<{ document: string }> }) {
  const { document } = await params;
  const documentType = documentFromSlug(document);
  if (!documentType) notFound();
  return (
    <>
      <h1 className="sr-only">{BUILD_H1[document as keyof typeof BUILD_H1]}</h1>
      <BuilderWizard documentType={documentType} />
    </>
  );
}
