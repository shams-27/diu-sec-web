import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const unicodeRange =
  "U+??,U+131,U+152-153,U+2BB-2BC,U+2C6,U+2DA,U+2DC,U+304,U+308,U+329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";

const faces = [
  {
    family: "Bebas Neue",
    cssFamily: "Bebas Neue",
    fallbackFamily: "Bebas Neue Fallback",
    file: "bebas-neue-400-latin.woff2",
    hash: "441b026df205d28954f61b6989c7bbd228c0adff42f746a266c6a5d89134bc34",
    weight: "400",
    ascent: "117.32%",
    descent: "39.11%",
    sizeAdjust: "76.72%",
  },
  {
    family: "Source Sans 3",
    cssFamily: '"Source Sans 3"',
    fallbackFamily: '"Source Sans 3 Fallback"',
    file: "source-sans-3-latin.woff2",
    hash: "587435ca9d90732b8c1ce4958222c6ad3ade2b875500188e1d318efbcb61f4c5",
    weight: "200 900",
    ascent: "109.21%",
    descent: "42.66%",
    sizeAdjust: "93.76%",
  },
  {
    family: "Geist Mono",
    cssFamily: "Geist Mono",
    fallbackFamily: "Geist Mono Fallback",
    file: "geist-mono-latin.woff2",
    hash: "5f3d6ad60f29d6cb708414ec6887163d63bf197377ef5417d2483ff31ace6c3b",
    weight: "100 900",
    ascent: "74.67%",
    descent: "21.92%",
    sizeAdjust: "134.59%",
  },
] as const;

const compact = (value: string): string => value.replace(/\s+/g, "");
const css = readFileSync("src/styles/globals.css", "utf8");

describe("exact fonts", () => {
  it.each(faces)("ships the exact $family WOFF2 bytes", ({ file, hash }) => {
    const path = `public/fonts/${file}`;
    expect(existsSync(path), path).toBe(true);
    const bytes = existsSync(path) ? readFileSync(path) : Buffer.alloc(0);
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(hash);
  });

  it.each(faces)("declares $family with the reference face and fallback metrics", (face) => {
    const expectedFace = compact(
      `@font-face{font-family:${face.cssFamily};font-style:normal;font-weight:${face.weight};font-display:swap;src:url(/fonts/${face.file})format("woff2");unicode-range:${unicodeRange}}`,
    );
    const expectedFallback = compact(
      `@font-face{font-family:${face.fallbackFamily};src:local(Arial);ascent-override:${face.ascent};descent-override:${face.descent};line-gap-override:0.0%;size-adjust:${face.sizeAdjust}}`,
    );
    expect(compact(css)).toContain(expectedFace);
    expect(compact(css)).toContain(expectedFallback);
  });

  it("resolves the three font variables in :root", () => {
    const root = css.match(/:root\s*\{([\s\S]*?)\}/)?.[1] ?? "";
    expect(compact(root)).toContain(compact('--font-bebas: "Bebas Neue", "Bebas Neue Fallback";'));
    expect(compact(root)).toContain(compact('--font-source-sans: "Source Sans 3", "Source Sans 3 Fallback";'));
    expect(compact(root)).toContain(compact('--font-geist-mono: "Geist Mono", "Geist Mono Fallback";'));
  });
});
