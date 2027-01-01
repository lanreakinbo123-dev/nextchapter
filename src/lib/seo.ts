import type { Metadata } from "next";

export const SITE_URL = "https://nextchaptercv.com";
export const INSTAGRAM_URL = "https://www.instagram.com/nextchapter4u";
export const FACEBOOK_URL = "https://www.facebook.com/mynextchapter4u";
export const SITE_NAME = "Next Chapter";
export const ORGANISATION_NAME = "Next Chapter Career Agency";
export const HOME_TITLE = "Next Chapter | AI CV, Cover Letter and Statement Builder";
export const HOME_DESCRIPTION =
  "Build an ATS-ready CV, cover letter, personal statement or Statement of Purpose for Nigeria and abroad. Preview the builder, then download PDF or Word.";

export const PUBLIC_ROUTES = [
  "/",
  "/build/cv",
  "/build/cover-letter",
  "/build/personal-statement",
  "/build/statement-of-purpose",
  "/pricing",
  "/linkedin-profile-optimiser",
  "/ats-cv-checker",
  "/interview-preparation",
  "/refund-policy",
] as const;

export const PAGE_SEO = {
  home: {
    path: "/",
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
  },
  cv: {
    path: "/build/cv",
    title: "CV Builder for Nigeria and Abroad | Next Chapter",
    description:
      "Build an ATS-ready CV with guided steps for education, NYSC, skills, and experience. Preview free, then download PDF or Word.",
  },
  coverLetter: {
    path: "/build/cover-letter",
    title: "Cover Letter Builder for Job Applications | Next Chapter",
    description:
      "Write a targeted cover letter for a role in Nigeria or abroad. Use guided prompts, preview the letter, then download PDF or Word.",
  },
  personalStatement: {
    path: "/build/personal-statement",
    title: "Personal Statement Builder for Study | Next Chapter",
    description:
      "Draft a personal statement for university or scholarship applications. Answer guided questions, preview the statement, then download PDF or Word.",
  },
  statementOfPurpose: {
    path: "/build/statement-of-purpose",
    title: "Student Visa Statement of Purpose Builder | Next Chapter",
    description:
      "Write a Student Visa Statement of Purpose for a named course and university. Fill the form free, then pay ₦10,000 for 7 days to generate and download.",
  },
  pricing: {
    path: "/pricing",
    title: "Weekly Pass and Monthly Pro Pricing | Next Chapter",
    description:
      "Weekly Pass is ₦5,000 and Monthly Pro is ₦20,000. Both unlock CV, cover letter, and statement downloads in PDF or Word, with a 24-hour guarantee.",
  },
  linkedin: {
    path: "/linkedin-profile-optimiser",
    title: "LinkedIn Profile Optimiser | Next Chapter",
    description:
      "Optimise a LinkedIn headline, About section, experience, skills, and keywords. ₦5,000 buys a 7-day pass. Never enter a LinkedIn password.",
  },
  ats: {
    path: "/ats-cv-checker",
    title: "Free ATS CV Checker for PDF and Word | Next Chapter",
    description:
      "Upload a PDF or Word CV for a free ATS readiness check, score rubric, and practical recommendations. No account or payment required.",
  },
  interview: {
    path: "/interview-preparation",
    title: "Free Interview Preparation Generator | Next Chapter",
    description:
      "Generate a free interview preparation pack from a job title, including common questions, STAR examples, tips, and questions to ask.",
  },
  refund: {
    path: "/refund-policy",
    title: "24-hour Money-back Guarantee | Next Chapter",
    description:
      "How to claim the Next Chapter 24-hour money-back guarantee for Weekly Pass, Monthly Pro, and other paid downloads.",
  },
  privacy: {
    path: "/privacy",
    title: "Privacy Policy for nextchaptercv.com | Next Chapter",
    description:
      "How Next Chapter collects and uses your name, email, phone, address, and CV content on nextchaptercv.com.",
  },
} as const;

export function absoluteUrl(path: string): string {
  if (!path || path === "/") return `${SITE_URL}/`;
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export function isPaymentReturn(searchParams?: Record<string, string | string[] | undefined> | URLSearchParams | null): boolean {
  if (!searchParams) return false;
  if (searchParams instanceof URLSearchParams) {
    return Boolean(searchParams.get("reference") || searchParams.get("trxref"));
  }
  return Boolean(searchParams.reference || searchParams.trxref);
}

export function pageMetadata({
  title,
  description,
  path,
  index = true,
}: {
  title: string;
  description: string;
  path: string;
  index?: boolean;
}): Metadata {
  const url = absoluteUrl(path);
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: index ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: {
      title,
      description,
      url,
      siteName: SITE_NAME,
      locale: "en_GB",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export function organisationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: ORGANISATION_NAME,
    url: `${SITE_URL}/`,
    logo: `${SITE_URL}/next-chapter-mark.png`,
    email: "mynextchapter4u@gmail.com",
    sameAs: [INSTAGRAM_URL, FACEBOOK_URL],
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    inLanguage: "en-GB",
    publisher: {
      "@type": "Organization",
      name: ORGANISATION_NAME,
      url: `${SITE_URL}/`,
    },
  };
}

export function faqJsonLd(items: Array<{ q?: string; question?: string; a?: string; answer?: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.q || item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a || item.answer,
      },
    })),
  };
}

export function productJsonLd({
  name,
  description,
  price,
  path,
  available = true,
}: {
  name: string;
  description: string;
  price: string;
  path: string;
  available?: boolean;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name,
    description,
    brand: { "@type": "Brand", name: SITE_NAME },
    offers: {
      "@type": "Offer",
      priceCurrency: "NGN",
      price,
      availability: available ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url: absoluteUrl(path),
    },
  };
}

export function pricingJsonLd() {
  return [
    productJsonLd({
      name: "Weekly Pass",
      description: "Weekly pass unlocking CV, cover letter, and personal statement downloads in PDF or Word.",
      price: "5000",
      path: "/pricing",
    }),
    productJsonLd({
      name: "Monthly Pro",
      description: "Monthly pass unlocking CV, cover letter, and personal statement downloads in PDF or Word.",
      price: "20000",
      path: "/pricing",
    }),
    productJsonLd({
      name: "Statement of Purpose (Student Visa)",
      description: "Seven-day pass to generate and download a Student Visa Statement of Purpose.",
      price: "10000",
      path: "/build/statement-of-purpose",
    }),
  ];
}
