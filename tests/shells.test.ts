import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { AdminShell } from "../src/shared/shell/AdminShell";
import { PublicShell } from "../src/shared/shell/PublicShell";

vi.mock("../src/shared/auth/use-session", () => ({
  useSession: () => ({
    state: {
      kind: "ready",
      user: {
        sub: "admin@diu.edu.bd",
        email: "admin@diu.edu.bd",
        name: "Admin",
        id: "user-1",
        role: "SUPER_ADMIN",
        wingId: null,
      },
    },
    refresh: async () => ({ kind: "ready" }),
  }),
}));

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

  it("renders the reference admin shell with all A-01 to A-12 sections", () => {
    const shell = shellSource("AdminShell.tsx");
    const sidebar = shellSource("AdminSidebar.tsx");
    const html = renderShell(createElement(AdminShell, null, "Admin page"));

    expect(html.indexOf("Skip to content")).toBeLessThan(html.indexOf("<details"));
    expect(html).toContain('href="#main"');
    expect(html).toContain('id="main"');
    expect(html).toContain("<details");
    expect(html).toContain("Admin menu");
    expect(html).toContain('aria-label="Admin navigation"');
    expect(html).toContain("hidden w-64 shrink-0 border-r border-border bg-card p-4 lg:block");
    expect(shell).toContain("<AdminSidebar links={links} />");
    expect(sidebar).toContain('aria-current={active ? "page" : undefined}');
    for (const label of [
      "A-01 Dashboard",
      "A-02 Members",
      "A-03 Committee",
      "A-04 Wings",
      "A-05 Events",
      "A-06 Certificates",
      "A-07 Magazine",
      "A-08 Projects",
      "A-09 Hall of Fame",
      "A-10 Notices",
      "A-11 Resources",
      "A-11 Sponsors",
      "A-11 Gallery",
      "A-12 Access",
      "A-12 Audit",
    ]) {
      expect(html).toContain(label);
    }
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
      "/admin/access",
      "/admin/audit",
    ]) {
      expect(html).toContain(`href="${href}"`);
    }
  });

  it("renders the reference admin banner, logo and role pill without sign-in controls", () => {
    const shell = shellSource("AdminShell.tsx");
    const html = renderShell(createElement(AdminShell, null, "Admin page"));

    expect(shell).toContain("admin-banner flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-6");
    expect(html).toContain('<img src="/sec_logo.png" alt="DIU SEC" width="82" height="40"');
    expect(html).toContain('class="h-10 w-auto"');
    expect(html).toContain("Administration");
    expect(html).toContain("DIU SEC control room");
    expect(html).toContain('<span class="pill">SUPER ADMIN</span>');
    expect(html).toContain('href="/"');
    expect(html).toContain("View site");
    expect(shell).not.toContain("SignOutButton");
    expect(shell).not.toContain("AuthButtons");
    expect(html).not.toContain("Sign in");
  });
});
