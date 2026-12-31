import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Choose a document | Next Chapter",
  robots: { index: false, follow: false },
};

export default function BuilderLayout({ children }: { children: React.ReactNode }) {
  return children;
}
