/**
 * Regenerates the standalone brand files from the emblem geometry.
 *   npm run brand
 * Output: public/brand/*.svg and src/app/icon.svg
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { emblemSvg, faviconSvg } from "../src/lib/brand/emblem.ts";

const root = join(import.meta.dirname, "..");
const out = (name: string, svg: string) => {
  writeFileSync(join(root, name), `${svg}\n`);
  console.log("wrote", name);
};

out("public/brand/emblem-gold.svg", emblemSvg({ id: "na" }));
out("public/brand/emblem-embossed.svg", emblemSvg({ id: "na", variant: "embossed" }));
out("public/brand/emblem-embossed-on-olive.svg", emblemSvg({ id: "na", variant: "embossed", background: "#2c3d32", pad: 40 }));
out("public/brand/emblem-mono-walnut.svg", emblemSvg({ id: "na", variant: "mono", color: "#44352f" }));
out("public/brand/emblem-mono-ivory.svg", emblemSvg({ id: "na", variant: "mono", color: "#f7f4ed" }));
out("public/brand/emblem-mono-black.svg", emblemSvg({ id: "na", variant: "mono", color: "#000000" }));
out("public/brand/favicon.svg", faviconSvg());
out("src/app/icon.svg", faviconSvg());
