import assert from "node:assert/strict";
import {
  HOME_DESCRIPTION,
  HOME_TITLE,
  PAGE_SEO,
  PUBLIC_ROUTES,
  SITE_URL,
  faqJsonLd,
  FACEBOOK_URL,
  INSTAGRAM_URL,
  organisationJsonLd,
  pricingJsonLd,
  productJsonLd,
  websiteJsonLd,
} from "../src/lib/seo";
import { HOME_FAQS } from "../src/lib/faq-copy";

assert.equal(SITE_URL, "https://nextchaptercv.com");
assert.ok(HOME_TITLE.length >= 55 && HOME_TITLE.length <= 60, `homepage title length ${HOME_TITLE.length}`);
assert.ok(HOME_DESCRIPTION.length >= 150 && HOME_DESCRIPTION.length <= 155, `homepage description length ${HOME_DESCRIPTION.length}`);
assert.equal(HOME_TITLE, "Next Chapter | AI CV, Cover Letter and Statement Builder");

const titles = Object.values(PAGE_SEO).map((page) => page.title);
assert.equal(new Set(titles).size, titles.length, "page titles must be unique");
for (const page of Object.values(PAGE_SEO)) {
  assert.ok(page.title.length > 20, `${page.path} title is too short`);
  assert.ok(page.description.length >= 70, `${page.path} description is too short`);
}

assert.deepEqual([...PUBLIC_ROUTES], [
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
]);

const organisation = organisationJsonLd();
assert.equal(organisation["@type"], "Organization");
assert.equal(organisation.name, "Next Chapter Career Agency");
assert.equal(organisation.url, "https://nextchaptercv.com/");
assert.deepEqual(organisation.sameAs, [INSTAGRAM_URL, FACEBOOK_URL]);
assert.equal(INSTAGRAM_URL, "https://www.instagram.com/nextchapter4u");
assert.equal(FACEBOOK_URL, "https://www.facebook.com/mynextchapter4u");

const website = websiteJsonLd();
assert.equal(website["@type"], "WebSite");
assert.equal(website.url, "https://nextchaptercv.com/");

const faq = faqJsonLd([...HOME_FAQS]);
assert.equal(faq["@type"], "FAQPage");
assert.equal(faq.mainEntity.length, HOME_FAQS.length);
assert.equal(faq.mainEntity[0].name, HOME_FAQS[0].q);

const prices = pricingJsonLd();
assert.deepEqual(
  prices.map((item) => item.offers.price),
  ["5000", "20000", "10000"]
);
assert.ok(prices.every((item) => item.offers.priceCurrency === "NGN"));

assert.equal(pricingJsonLd().some((item) => item.name === "Statement of Purpose (Student Visa)" && item.offers.price === "10000"), true);

const linkedin = productJsonLd({
  name: "LinkedIn Profile Optimiser",
  description: "Optimise a LinkedIn profile from pasted text, a CV, or professional experience.",
  price: "5000",
  path: "/linkedin-profile-optimiser",
});
assert.equal(linkedin.offers.price, "5000");

const serialised = JSON.stringify([organisation, website, faq, prices, linkedin]);
assert.equal(serialised.includes("matcher"), false);
assert.equal(serialised.includes("JD CV"), false);
JSON.parse(serialised);

console.log("All SEO unit checks passed.");
