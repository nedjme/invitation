import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { emblemSvg } from "@/lib/brand/emblem";

// Shared by every page, including personal invitations: contains no guest data.
export const alt = "Nedjm Eddine & Ayoub — 22 May 2027";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const IVORY = "#f7f4ed";
const LIMESTONE = "#eae2d4";
const TERRACOTTA = "#b17b55";
const BRASS = "#c5a66d";
const BRASS_DEEP = "#84693c";
const WALNUT = "#44352f";

// The N × A emblem, drawn from the same geometry as everywhere else.
const EMBLEM = `data:image/svg+xml;base64,${Buffer.from(emblemSvg({ id: "og", variant: "gold", detail: "medium", size: 190, pad: 6 })).toString("base64")}`;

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

        {/* eslint-disable-next-line @next/next/no-img-element -- rendered by next/og */}
        <img src={EMBLEM} width={190} height={190} alt="" />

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
