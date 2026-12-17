import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

// Shared by every page, including personal invitations: contains no guest data.
export const alt = "Nedjm Eddine & Sadry — 22 May 2027";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const [light, italic, script] = await Promise.all([
    readFile(join(process.cwd(), "assets/CormorantGaramond-Light.ttf")),
    readFile(join(process.cwd(), "assets/CormorantGaramond-Italic.ttf")),
    readFile(join(process.cwd(), "assets/PinyonScript-Regular.ttf")),
  ]);

  const gold = "#b0905a";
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
          background: "radial-gradient(circle at 50% 40%, #f1e6d1 0%, #faf6ef 60%)",
          color: "#2b2324",
          fontFamily: "Cormorant",
        }}
      >
        <div style={{ position: "absolute", top: 28, left: 28, right: 28, bottom: 28, border: `1px solid ${gold}66`, display: "flex" }} />
        <div style={{ position: "absolute", top: 36, left: 36, right: 36, bottom: 36, border: `1px solid ${gold}33`, display: "flex" }} />

        <div
          style={{
            width: 150,
            height: 150,
            borderRadius: 999,
            border: `1.5px solid ${gold}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            position: "relative",
          }}
        >
          <span style={{ fontSize: 84, color: "#5c1a2b", marginTop: -12, marginRight: 8 }}>N</span>
          <span style={{ fontSize: 84, fontStyle: "italic", color: "#86683a", marginTop: 20, marginLeft: -16 }}>S</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", marginTop: 36, fontSize: 74, fontWeight: 300 }}>
          Nedjm Eddine
          <span style={{ fontFamily: "Pinyon", color: gold, fontSize: 80, margin: "0 28px" }}>&amp;</span>
          Sadry
        </div>
        <div style={{ marginTop: 18, fontSize: 30, letterSpacing: 10, color: "#86683a" }}>22 · 05 · 2027 — TRAPPES</div>
        <div style={{ marginTop: 26, fontSize: 30, fontStyle: "italic", color: "#5d5350" }}>
          You are warmly invited · Vous êtes invités
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Cormorant", data: light, weight: 300, style: "normal" },
        { name: "Cormorant", data: italic, weight: 400, style: "italic" },
        { name: "Pinyon", data: script, weight: 400, style: "normal" },
      ],
    },
  );
}
