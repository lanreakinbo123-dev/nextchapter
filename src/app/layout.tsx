import type { Metadata } from "next";
import { Inter } from "next/font/google";
import JsonLd from "@/components/JsonLd";
import { HOME_DESCRIPTION, HOME_TITLE, SITE_NAME, SITE_URL, organisationJsonLd, websiteJsonLd } from "@/lib/seo";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: HOME_TITLE,
  description: HOME_DESCRIPTION,
  keywords: [
    "Nigerian CV builder",
    "Next Chapter AI",
    "ATS resume Nigeria",
    "Cover letter generator Lagos",
    "Statement of Purpose builder",
    "NYSC graduate trainee CV",
    "MS Word CV download",
    "PDF CV maker",
  ],
  authors: [{ name: "Next Chapter Career Agency" }],
  icons: {
    icon: "/next-chapter-mark.png",
    apple: "/next-chapter-mark.png",
  },
  openGraph: {
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    url: `${SITE_URL}/`,
    siteName: SITE_NAME,
    locale: "en_GB",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-GB" className={inter.variable} data-layout="black" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("nextchapter_layout");document.documentElement.setAttribute("data-layout",t==="white"?"white":"black");}catch(e){document.documentElement.setAttribute("data-layout","black");}`,
          }}
        />
        <JsonLd data={[organisationJsonLd(), websiteJsonLd()]} />
      </head>
      <body className="min-h-screen bg-[#070b18] text-slate-100 antialiased selection:bg-amber-500 selection:text-white">
        {children}
      </body>
    </html>
  );
}
