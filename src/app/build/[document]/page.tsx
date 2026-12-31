import { notFound } from "next/navigation";
import BuilderWizard from "@/components/builder/BuilderWizard";
import { documentFromSlug } from "@/lib/builder-flow";

export default async function BuildDocumentPage({ params }: { params: Promise<{ document: string }> }) {
  const { document } = await params;
  const documentType = documentFromSlug(document);
  if (!documentType) notFound();
  return <BuilderWizard documentType={documentType} />;
}
