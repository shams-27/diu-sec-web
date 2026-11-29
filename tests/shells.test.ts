import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AdminShell } from "../src/shared/shell/AdminShell";
import { PublicShell } from "../src/shared/shell/PublicShell";

function renderShell(shell: ReactNode): string {
  return renderToStaticMarkup(createElement(MemoryRouter, null, shell));
}

describe("shells", () => {
  it("exposes public navigation, the brutalist layer and a first skip link", () => {
    const html = renderShell(createElement(PublicShell, null, "Public page"));

    expect(html).toMatch(/<div class="[^"]*public-brutal/);
    expect(html.indexOf("Skip to content")).toBeLessThan(html.indexOf('aria-label="DIU SEC home"'));
    expect(html).toContain('<main id="main-content"');
    for (const href of ["/committee", "/wings", "/events", "/verify", "/join", "/magazine", "/projects", "/hall-of-fame", "/notices", "/resources", "/partners", "/gallery", "/faq", "/contact"]) {
      expect(html).toContain(`href="${href}"`);
    }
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
