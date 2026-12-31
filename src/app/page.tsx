import type { Metadata } from "next";
import HomePage from "@/components/HomePage";
import JsonLd from "@/components/JsonLd";
import { HOME_FAQS } from "@/lib/faq-copy";
import { PAGE_SEO, faqJsonLd, isPaymentReturn, pageMetadata } from "@/lib/seo";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const params = await searchParams;
  return pageMetadata({
    ...PAGE_SEO.home,
    index: !isPaymentReturn(params),
  });
}

export default function Home() {
  return (
    <>
      <JsonLd data={faqJsonLd([...HOME_FAQS])} />
      <HomePage />
    </>
  );
}
