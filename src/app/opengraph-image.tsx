import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Next Chapter Career Agency";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const logo = await readFile(join(process.cwd(), "public/next-chapter-mark.png"));
  const src = `data:image/png;base64,${logo.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          background: "linear-gradient(135deg, #F6D889 0%, #E8B84A 42%, #C9922A 100%)",
          color: "#1A1208",
          padding: "64px",
        }}
      >
        <div
          style={{
            display: "flex",
            width: "100%",
            height: "100%",
            borderRadius: "36px",
            background: "rgba(255, 248, 230, 0.28)",
            border: "3px solid rgba(26, 18, 8, 0.18)",
            padding: "48px 56px",
            alignItems: "center",
            gap: "48px",
          }}
        >
          <img src={src} width={280} height={280} alt="" />
          <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            <div style={{ fontSize: 28, letterSpacing: 4, textTransform: "uppercase", color: "#3F2A10" }}>
              Next Chapter Career Agency
            </div>
            <div style={{ fontSize: 64, fontWeight: 800, lineHeight: 1.05, color: "#1A1208" }}>
              AI CV, Cover Letter and Statement Builder
            </div>
            <div style={{ fontSize: 28, color: "#3F2A10" }}>
              ATS-ready PDF and Word for Nigeria and abroad
            </div>
          </div>
        </div>
      </div>
    ),
    size
  );
}
