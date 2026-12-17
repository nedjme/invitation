import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

// Shared by every page, including personal invitations: contains no guest data.
export const alt = "Nedjm Eddine & Ayoub — 22 May 2027";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const IVORY = "#f7f4ed";
const LIMESTONE = "#eae2d4";
const OLIVE = "#34483b";
const TERRACOTTA = "#b17b55";
const BRASS = "#c5a66d";
const BRASS_DEEP = "#84693c";
const WALNUT = "#44352f";

// Same horseshoe arch as the monogram (240 × 240 box).
const OUTER = "M47.25 208 V146 A84 84 0 1 1 192.75 146 V208";
const INNER = "M53.32 208 V142.5 A77 77 0 1 1 186.68 142.5 V208";
const STAR =
  "126.93,22.87 124.06,24.06 122.87,26.93 120.00,25.74 117.13,26.93 115.94,24.06 113.07,22.87 114.26,20.00 113.07,17.13 115.94,15.94 117.13,13.07 120.00,14.26 122.87,13.07 124.06,15.94 126.93,17.13 125.74,20.00";

export default async function OpenGraphImage() {
  const [light, italic] = await Promise.all([
    readFile(join(process.cwd(), "assets/CormorantGaramond-Light.ttf")),
    readFile(join(process.cwd(), "assets/CormorantGaramond-Italic.ttf")),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: `radial-gradient(circle at 50% 42%, ${LIMESTONE} 0%, ${IVORY} 62%)`,
          color: WALNUT,
          fontFamily: "Cormorant",
        }}
      >
        <div style={{ position: "absolute", top: 26, left: 26, right: 26, bottom: 26, border: `1px solid ${BRASS}88`, display: "flex" }} />
        <div style={{ position: "absolute", top: 33, left: 33, right: 33, bottom: 33, border: `1px solid ${BRASS}44`, display: "flex" }} />

        <div style={{ position: "relative", width: 168, height: 168, display: "flex" }}>
          <svg width="168" height="168" viewBox="0 0 240 240" style={{ position: "absolute", top: 0, left: 0 }}>
            <path d={OUTER} fill="none" stroke={BRASS} strokeWidth="2" />
            <path d={INNER} fill="none" stroke={BRASS} strokeWidth="1" />
            <path d="M34 208 H206" stroke={BRASS} strokeWidth="2" />
            <polygon points={STAR} fill={BRASS} />
          </svg>
          <span style={{ position: "absolute", left: 46, top: 44, fontSize: 70, color: OLIVE, lineHeight: 1 }}>N</span>
          <span style={{ position: "absolute", left: 82, top: 58, fontSize: 70, fontStyle: "italic", color: BRASS_DEEP, lineHeight: 1 }}>
            A
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", marginTop: 34, fontSize: 76, fontWeight: 300 }}>
          Nedjm Eddine
          <span style={{ fontStyle: "italic", color: TERRACOTTA, fontSize: 70, margin: "0 30px" }}>&amp;</span>
          Ayoub
        </div>
        <div style={{ marginTop: 16, fontSize: 28, letterSpacing: 10, color: BRASS_DEEP }}>22 · 05 · 2027 — TRAPPES</div>
        <div style={{ marginTop: 26, fontSize: 30, fontStyle: "italic", color: "#6a5a51" }}>
          You are warmly invited · Vous êtes invités
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Cormorant", data: light, weight: 300, style: "normal" },
        { name: "Cormorant", data: italic, weight: 400, style: "italic" },
      ],
    },
  );
}
