import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RouteTransition } from "../src/shared/shell/RouteTransition";
import { PageHero } from "../src/shared/ui/PageHero";
import { SectionTitle } from "../src/shared/ui/SectionTitle";
import { StatNumber } from "../src/shared/ui/StatNumber";

const repoRoot = new URL("../", import.meta.url);
function source(path: string): string {
  return readFileSync(new URL(path, repoRoot), "utf8");
}

describe("shared UI primitives", () => {
  it("renders the reference PageHero markup", () => {
    const html = renderToStaticMarkup(
      createElement(PageHero, {
        eyebrow: "Membership",
        title: "Join DIU SEC",
        description: "Apply now",
        children: createElement("span", null, "Start"),
      }),
    );

    expect(html).toContain(
      'class="hero-surface rise-in relative overflow-hidden rounded-3xl border border-border px-6 py-10 sm:px-10 sm:py-14"',
    );
    expect(html).toContain(
      'class="dot-grid pointer-events-none absolute -right-10 -top-10 size-48 opacity-40" aria-hidden="true"',
    );
    expect(html).toContain('<p class="eyebrow relative">Membership</p>');
    expect(html).toContain('<h1 class="page-title relative mt-3">Join DIU SEC</h1>');
    expect(html).toContain('<p class="lead-text relative mt-4">Apply now</p>');
    expect(html).toContain('<div class="relative mt-6"><span>Start</span></div>');
    expect(renderToStaticMarkup(createElement(PageHero, { eyebrow: "E", title: "T" }))).not.toContain("lead-text");
  });

  it("renders SectionTitle with the exact class and optional id", () => {
    const html = renderToStaticMarkup(createElement(SectionTitle, { id: "wings", children: "Our wings" }));

    expect(html).toBe('<h2 id="wings" class="section-title">Our wings</h2>');
    expect(renderToStaticMarkup(createElement(SectionTitle, { children: "News" }))).toBe(
      '<h2 class="section-title">News</h2>',
    );
  });

  it("keeps the final StatNumber value available to screen readers", () => {
    const html = renderToStaticMarkup(createElement(StatNumber, { value: "1,200+" }));

    expect(html).toBe('<span class="sr-only">1,200+</span><span aria-hidden="true">1,200+</span>');
    const code = source("src/shared/ui/StatNumber.tsx");
    expect(code).toContain('matchMedia("(prefers-reduced-motion: reduce)").matches');
    expect(code).toContain("IntersectionObserver");
    expect(code).toContain("clearInterval");
  });

  it("drives the page-fade transition from React Router location", () => {
    const code = source("src/shared/shell/RouteTransition.tsx");

    expect(typeof RouteTransition).toBe("function");
    expect(code).toContain("useLocation");
    expect(code).toContain('enter="page-fade"');
    expect(code).toContain('exit="page-fade"');
    expect(code).toContain('default="none"');
    expect(code).toMatch(/key=\{[^}]*(pathname|location)/);
  });

  it("scopes the page fade to public page content", () => {
    const router = source("src/app/router.tsx");
    const publicShell = source("src/shared/shell/PublicShell.tsx");
    const adminShell = source("src/shared/shell/AdminShell.tsx");

    expect(router).not.toContain("RouteTransition");
    expect(publicShell).toMatch(/<RouteTransition>\s*\{children\}\s*<\/RouteTransition>/);
    expect(adminShell).not.toContain("RouteTransition");
    expect(adminShell).not.toContain("page-fade");
  });

  it("has view-transition classes and reduced-motion rules in globals.css", () => {
    const css = source("src/styles/globals.css");

    expect(css).toContain("::view-transition-old(.page-fade)");
    expect(css).toContain("::view-transition-new(.page-fade)");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain("animation-duration: 0s !important");
    expect(css).toContain("animation-delay: 0s !important");
  });

  it("uses plain elements without cn or @base-ui/react", () => {
    for (const path of [
      "src/shared/ui/PageHero.tsx",
      "src/shared/ui/SectionTitle.tsx",
      "src/shared/ui/StatNumber.tsx",
      "src/shared/shell/RouteTransition.tsx",
    ]) {
      const code = source(path);
      expect(code).not.toContain("@base-ui/react");
      expect(code).not.toContain("from \"cn\"");
    }
  });
});
