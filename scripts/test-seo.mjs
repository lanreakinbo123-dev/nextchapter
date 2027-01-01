#!/usr/bin/env node
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const APP_PORT = Number(process.env.APP_PORT || 3095);
const APP = `http://127.0.0.1:${APP_PORT}`;
const DATABASE_URL = process.env.DATABASE_URL || "postgresql://nextchapter:nextchapter@127.0.0.1:5432/app_db";
const SITE = "https://nextchaptercv.com";

const PUBLIC_PAGES = [
  { path: "/", title: "Next Chapter | AI CV, Cover Letter and Statement Builder", h1: "Build your next chapter" },
  { path: "/build/cv", title: "CV Builder for Nigeria and Abroad | Next Chapter", h1: "CV Builder" },
  { path: "/build/cover-letter", title: "Cover Letter Builder for Job Applications | Next Chapter", h1: "Cover Letter Builder" },
  { path: "/build/personal-statement", title: "Personal Statement Builder for Study | Next Chapter", h1: "Personal Statement Builder" },
  { path: "/build/statement-of-purpose", title: "Student Visa Statement of Purpose Builder | Next Chapter", h1: "Statement of Purpose (Student Visa)" },
  { path: "/pricing", title: "Weekly Pass and Monthly Pro Pricing | Next Chapter", h1: "Simple pricing" },
  { path: "/linkedin-profile-optimiser", title: "LinkedIn Profile Optimiser | Next Chapter", h1: "LinkedIn Profile Optimiser" },
  { path: "/ats-cv-checker", title: "Free ATS CV Checker for PDF and Word | Next Chapter", h1: "Free ATS CV Checker" },
  { path: "/interview-preparation", title: "Free Interview Preparation Generator | Next Chapter", h1: "Free Interview Preparation Generator" },
  { path: "/refund-policy", title: "24-hour Money-back Guarantee | Next Chapter", h1: "24-hour money-back guarantee" },
];

function assert(condition, message) {
  if (!condition) throw new Error(message);
  console.log(`PASS  ${message}`);
}

function startApp() {
  return spawn("npx", ["next", "start", "-p", String(APP_PORT)], {
    cwd: ROOT,
    detached: true,
    env: { ...process.env, DATABASE_URL, PAYMENT_SESSION_SECRET: "nextchapter-seo-test", AI_TEST_DOUBLE: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
}

async function waitForApp() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`${APP}/api/health`);
      if (res.ok) return;
    } catch {
      /* retry */
    }
    await delay(250);
  }
  throw new Error("App did not become ready");
}

function meta(html, name) {
  const property = html.match(new RegExp(`<meta[^>]+(?:name|property)="${name}"[^>]+content="([^"]*)"`, "i"));
  if (property) return property[1];
  const reversed = html.match(new RegExp(`<meta[^>]+content="([^"]*)"[^>]+(?:name|property)="${name}"`, "i"));
  return reversed?.[1] || "";
}

function canonical(html) {
  const match = html.match(/<link[^>]+rel="canonical"[^>]+href="([^"]+)"/i) || html.match(/<link[^>]+href="([^"]+)"[^>]+rel="canonical"/i);
  return match?.[1] || "";
}

function jsonLdBlocks(html) {
  return [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].map((match) => JSON.parse(match[1]));
}

async function main() {
  const child = startApp();
  try {
    await waitForApp();

    const robots = await fetch(`${APP}/robots.txt`);
    const robotsText = await robots.text();
    assert(robots.ok, "robots.txt responds");
    assert(robotsText.includes("Allow: /"), "robots.txt allows public pages");
    assert(robotsText.includes("Disallow: /api/"), "robots.txt disallows API paths");
    assert(robotsText.includes("Disallow: /builder"), "robots.txt disallows builder draft paths");
    assert(robotsText.includes(`${SITE}/sitemap.xml`), "robots.txt points to the apex sitemap");
    assert(!robotsText.includes("nextchapter.ng"), "robots.txt has no nextchapter.ng host");

    const sitemap = await fetch(`${APP}/sitemap.xml`);
    const sitemapText = await sitemap.text();
    assert(sitemap.ok, "sitemap.xml responds");
    for (const page of PUBLIC_PAGES) {
      const loc = page.path === "/" ? `${SITE}/` : `${SITE}${page.path}`;
      assert(sitemapText.includes(`<loc>${loc}</loc>`), `sitemap lists ${loc}`);
    }
    assert(!sitemapText.includes("www.nextchaptercv.com"), "sitemap uses the apex host");
    assert(!sitemapText.includes("/api/"), "sitemap omits API routes");
    assert(!sitemapText.includes("matcher"), "sitemap omits the removed matcher");

    const titles = new Set();
    for (const page of PUBLIC_PAGES) {
      const res = await fetch(`${APP}${page.path}`);
      const html = await res.text();
      assert(res.ok, `${page.path} responds`);
      assert(html.includes(`<title>${page.title}</title>`), `${page.path} has the expected title`);
      titles.add(page.title);
      const description = meta(html, "description");
      assert(description.length >= 70, `${page.path} has a meta description`);
      const expectedCanonical = page.path === "/" ? [`${SITE}/`, SITE] : [`${SITE}${page.path}`, `${SITE}${page.path}/`];
      assert(expectedCanonical.includes(canonical(html)), `${page.path} canonical uses the apex host`);
      assert(expectedCanonical.includes(meta(html, "og:url")), `${page.path} og:url uses the apex host`);
      assert(meta(html, "og:site_name") === "Next Chapter", `${page.path} has og:site_name`);
      assert(meta(html, "og:locale") === "en_GB", `${page.path} has og:locale en_GB`);
      assert(meta(html, "twitter:card") === "summary_large_image", `${page.path} uses summary_large_image`);
      assert(!html.includes("nextchapter.ng"), `${page.path} has no nextchapter.ng reference`);
      if (page.h1) assert(html.includes(page.h1), `${page.path} includes H1 text`);
      const h1Count = [...html.matchAll(/<h1[\s>]/gi)].length;
      assert(h1Count === 1, `${page.path} has a single H1 (got ${h1Count})`);
      const blocks = jsonLdBlocks(html);
      assert(blocks.length > 0, `${page.path} includes JSON-LD`);
      const serialised = JSON.stringify(blocks);
      assert(!serialised.includes("matcher") && !serialised.includes("JD CV"), `${page.path} JSON-LD omits the matcher`);
    }
    assert(titles.size === PUBLIC_PAGES.length, "public page titles are unique");

    const home = await (await fetch(`${APP}/`)).text();
    assert(meta(home, "description").length >= 150 && meta(home, "description").length <= 155, "homepage description is 150-155 characters");
    const homeLd = jsonLdBlocks(home);
    const organisation = homeLd.find((item) => item["@type"] === "Organization" && item.name === "Next Chapter Career Agency");
    assert(organisation, "homepage has Organization JSON-LD");
    assert(Array.isArray(organisation.sameAs) && organisation.sameAs.includes("https://www.instagram.com/nextchapter4u"), "Organization sameAs includes Instagram");
    assert(organisation.sameAs.includes("https://www.facebook.com/mynextchapter4u"), "Organization sameAs includes Facebook");
    assert(homeLd.some((item) => item["@type"] === "WebSite"), "homepage has WebSite JSON-LD");
    assert(homeLd.some((item) => item["@type"] === "FAQPage"), "homepage has FAQPage JSON-LD");
    assert(home.includes("Can I download PDF and Word?"), "homepage FAQ questions are visible in HTML");
    assert(home.includes("The weekly pass is ₦5,000"), "homepage FAQ answers are present in HTML");

    const pricing = jsonLdBlocks(await (await fetch(`${APP}/pricing`)).text());
    const pricingPrices = pricing.filter((item) => item["@type"] === "Product").map((item) => item.offers.price).sort();
    assert(JSON.stringify(pricingPrices) === JSON.stringify(["10000", "20000", "5000"]), "pricing JSON-LD has Weekly Pass, Monthly Pro, and Student Visa SoP");
    const supportingGone = await fetch(`${APP}/supporting-statement-generator`);
    assert(supportingGone.status === 404, "supporting statement page is removed from the sitemap surface");
    assert(!sitemapText.includes("supporting-statement"), "sitemap omits the supporting statement generator");
    const sopLd = jsonLdBlocks(await (await fetch(`${APP}/build/statement-of-purpose`)).text());
    assert(sopLd.some((item) => item["@type"] === "Product" && item.offers.price === "10000" && item.offers.priceCurrency === "NGN"), "student visa SoP JSON-LD price is 10000 NGN");

    const linkedin = jsonLdBlocks(await (await fetch(`${APP}/linkedin-profile-optimiser`)).text());
    assert(linkedin.some((item) => item["@type"] === "Product" && item.offers.price === "5000" && item.offers.priceCurrency === "NGN"), "LinkedIn JSON-LD price is 5000 NGN");

    const ats = jsonLdBlocks(await (await fetch(`${APP}/ats-cv-checker`)).text());
    assert(!ats.some((item) => item["@type"] === "Product" || item.offers), "free ATS checker has no paid Offer");
    const interview = jsonLdBlocks(await (await fetch(`${APP}/interview-preparation`)).text());
    assert(!interview.some((item) => item["@type"] === "Product" || item.offers), "free interview tool has no paid Offer");

    const builder = await (await fetch(`${APP}/builder`)).text();
    assert(/noindex/i.test(builder), "builder index is noindex");
    const paymentReturn = await (await fetch(`${APP}/?reference=seo-test`)).text();
    assert(/noindex/i.test(paymentReturn), "payment-return homepage is noindex");

    const og = await fetch(`${APP}/opengraph-image`);
    const ogBytes = Buffer.from(await og.arrayBuffer());
    assert(og.ok, "opengraph-image responds");
    assert((og.headers.get("content-type") || "").includes("image/png"), "opengraph-image is a PNG");
    assert(ogBytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), "opengraph-image has a PNG header");

    const twitter = await fetch(`${APP}/twitter-image`);
    assert(twitter.ok, "twitter-image responds");

    console.log("All SEO checks passed.");
  } finally {
    try {
      process.kill(-child.pid, "SIGTERM");
    } catch {
      child.kill("SIGTERM");
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
