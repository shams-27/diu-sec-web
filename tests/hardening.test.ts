import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../src/styles/globals.css", import.meta.url), "utf8");

/** Extract a top-level at-rule body so assertions cannot pass on an unrelated `animation: none`. */
function atRuleBody(cssText: string, preamble: string): string {
  const start = cssText.indexOf(preamble);
  if (start < 0) return "";
  const open = cssText.indexOf("{", start);
  let depth = 0;
  for (let index = open; index < cssText.length; index += 1) {
    if (cssText[index] === "{") depth += 1;
    if (cssText[index] === "}" && --depth === 0) return cssText.slice(open + 1, index);
  }
  return "";
}

describe("reduced-motion hardening", () => {
  const block = atRuleBody(css, "@media (prefers-reduced-motion: reduce)");

  it("disables the motion utilities used across public and admin pages", () => {
    expect(block).toMatch(/\.rise-in[\s\S]*?animation:\s*none/);
    expect(block).toMatch(/\.pattern-surface[\s\S]*?animation:\s*none/);
    expect(block).toMatch(/\.nav-drawer[\s\S]*?transition:\s*none/);
    expect(block).toMatch(/::view-transition[\s\S]*?animation-duration:\s*0s/);
  });
});
