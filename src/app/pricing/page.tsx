import JsonLd from "@/components/JsonLd";
import PricingPage from "@/components/PricingPage";
import { PAGE_SEO, pageMetadata, pricingJsonLd } from "@/lib/seo";

export const metadata = pageMetadata(PAGE_SEO.pricing);

export default function PricingRoute() {
  return (
    <>
      <JsonLd data={pricingJsonLd()} />
      <PricingPage />
    </>
  );
}
