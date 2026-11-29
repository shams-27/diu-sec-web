import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AdminShell } from "../src/shared/shell/AdminShell";
import { PublicShell } from "../src/shared/shell/PublicShell";

const PUBLIC_ROUTES = [
  "/committee",
  "/wings",
  "/join",
  "/events",
  "/magazine",
  "/hall-of-fame",
  "/projects",
  "/verify",
  "/notices",
  "/resources",
  "/partners",
  "/gallery",
  "/faq",
  "/contact",
];

function shellSource(name: string): string {
  return readFileSync(new URL(`../src/shared/shell/${name}`, import.meta.url), "utf8");
}

function renderShell(shell: ReactNode): string {
  return renderToStaticMarkup(createElement(MemoryRouter, null, shell));
}

describe("shells", () => {
  it("composes the reference public shell without auth buttons", () => {
    const shell = shellSource("PublicShell.tsx");

    expect(shell).not.toContain("AuthButtons");
    expect(shell).toContain("SiteHeader");
    expect(shell).toContain("SiteFooter");
    expect(shell).toContain("public-brutal pattern-surface flex min-h-screen flex-col");
    expect(shell).toContain('href="#main"');
    expect(shell).toContain("sr-only focus:not-sr-only");
    expect(shell).toContain('id="main"');
    expect(shell).toContain("max-w-[1440px]");
    expect(shell).toContain("px-6 py-10 sm:px-10 lg:px-16");
  });

  it("renders a sticky header with a left-edge menu and the 82x40 logo", () => {
    const header = shellSource("SiteHeader.tsx");
    const html = renderShell(createElement(PublicShell, null, "Public page"));

    expect(header).toContain("sticky top-0 z-40");
    expect(header).toContain("max-w-[1440px]");
    expect(header).toContain("px-6 py-3 sm:px-10 lg:px-16");
    expect(header).toContain("Join Now");
    expect(html).toContain('aria-label="Menu"');
    expect(html.indexOf('aria-label="Menu"')).toBeLessThan(html.indexOf('href="/"'));
    expect(html).toContain('<img src="/sec_logo.png" alt="DIU SEC" width="82" height="40"');
    expect(html).toContain('class="h-10 w-auto"');
    expect(html).toContain('href="/join"');
  });

  it("exposes all 14 public routes in a native dialog drawer", () => {
    const drawer = shellSource("SiteNavDrawer.tsx");
    const html = renderShell(createElement(PublicShell, null, "Public page"));
    const routes = [...drawer.matchAll(/href:\s*"(\/[^"]+)"/g)].map((match) => match[1]);

    expect(routes).toEqual(PUBLIC_ROUTES);
    expect(drawer).toContain("<dialog");
    expect(drawer).toContain("showModal()");
    expect(drawer).toContain('aria-label="Quick links"');
    expect(drawer).toContain("aria-expanded={open}");
    expect(drawer).toContain('aria-haspopup="dialog"');
    for (const href of PUBLIC_ROUTES) {
      expect(html).toContain(`href="${href}"`);
    }
  });

  it("renders the minimal reference footer", () => {
    const footer = shellSource("SiteFooter.tsx");
    const html = renderShell(createElement(PublicShell, null, "Public page"));

    expect(footer).toContain("max-w-[1440px]");
    expect(footer).toContain("px-6 py-10 sm:px-10 lg:px-16");
    expect(html).toContain("Software Engineering Club");
    expect(html).toContain("Daffodil International University · Department of Software Engineering.");
    expect(html).toContain("© DIU SEC. All rights reserved.");
  });

  it("exposes admin navigation and a first skip link", () => {
    const html = renderShell(createElement(AdminShell, null, "Admin page"));

    expect(html.indexOf("Skip to content")).toBeLessThan(html.indexOf('aria-label="DIU SEC admin"'));
    expect(html).toContain('<main id="main-content"');
    for (const href of [
      "/admin",
      "/admin/members",
      "/admin/committee",
      "/admin/wings",
      "/admin/events",
      "/admin/certificates",
      "/admin/magazine",
      "/admin/projects",
      "/admin/hall-of-fame",
      "/admin/notices",
      "/admin/resources",
      "/admin/sponsors",
      "/admin/gallery",
    ]) {
      expect(html).toContain(`href="${href}"`);
    }
  });
});
