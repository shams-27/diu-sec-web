import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiUrl, referenceAdminCookie, spaAdminCookie } from "../e2e/visual-cookies";
import { visualRoutes } from "../e2e/visual-routes";

function source(path: string): string {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

const publicEntries = [
  "/", "/committee", "/wings", "/events", "/magazine", "/hall-of-fame", "/projects",
  "/verify", "/notices", "/resources", "/partners", "/gallery", "/faq", "/contact",
];
const detailPaths = [
  "/wings/:slug", "/events/:slug", "/magazine/:issueId", "/verify/:certId", "/join/:memberId",
];
const adminPaths = [
  "/admin", "/admin/members", "/admin/committee", "/admin/wings", "/admin/events",
  "/admin/events/:id", "/admin/events/:id/checkin", "/admin/certificates", "/admin/magazine",
  "/admin/projects", "/admin/hall-of-fame", "/admin/notices", "/admin/resources",
  "/admin/sponsors", "/admin/gallery", "/admin/access", "/admin/audit",
];

afterEach(() => vi.unstubAllEnvs());

describe("visual harness", () => {
  it("pins Playwright exactly and adds Recharts", () => {
    const pkg = JSON.parse(source("package.json"));
    expect(pkg.devDependencies["@playwright/test"]).toBe("1.65.1");
    expect(pkg.dependencies.recharts).toBe("^3.11.1");
  });

  it("splits conventional and visual Playwright projects without overlap", () => {
    const config = source("playwright.config.ts");
    expect(config).toMatch(/name:\s*"chromium"/);
    expect(config).toMatch(/name:\s*"visual"/);
    expect(config).toMatch(/testIgnore:\s*"\*\*\/visual\.spec\.ts"/);
    expect(config).toMatch(/testMatch:\s*"\*\*\/visual\.spec\.ts"/);
    expect(config).toContain("VISUAL_BASE_URL");
    expect(config).toContain("http://localhost:5173");
  });

  it("lists every public, detail and admin baseline route", () => {
    const paths = visualRoutes.map((route) => route.path);
    for (const path of [...publicEntries, "/join", ...detailPaths, ...adminPaths]) {
      expect(paths).toContain(path);
    }
    expect(new Set(visualRoutes.map((route) => `${route.name}:${route.path}`)).size).toBe(visualRoutes.length);
    expect(visualRoutes.filter((route) => route.admin).map((route) => route.path)).toEqual(adminPaths);
    expect(visualRoutes.some((route) => route.prepare)).toBe(true);
  });

  it("uses a zero-diff full-page screenshot contract at both viewports", () => {
    const spec = source("e2e/visual.spec.ts");
    for (const fragment of [
      "clock.setFixedTime", "2026-11-29T00:00:00Z", 'reducedMotion: "reduce"',
      "fullPage: true", 'animations: "disabled"', 'caret: "hide"', 'scale: "css"',
      "threshold: 0", "maxDiffPixelRatio: 0", "toHaveScreenshot",
      "width: 360, height: 740", "width: 1440, height: 900",
    ]) {
      expect(spec).toContain(fragment);
    }
    expect(spec).toContain("addCookies");
  });

  it("fails closed when a visual route returns an error page", () => {
    const spec = source("e2e/visual.spec.ts");
    for (const fragment of [
      "const response = await page.goto",
      "expect(response?.ok()).toBe(true)",
      'page.getByText("Something went wrong")',
    ]) {
      expect(spec).toContain(fragment);
    }
  });

  it("keeps captures read-only by blocking the export prefetch", () => {
    const spec = source("e2e/visual.spec.ts");
    for (const fragment of [
      'page.route("**/api/admin/members/export*"',
      "route.abort()",
    ]) {
      expect(spec).toContain(fragment);
    }
  });

  it("provides distinct reference and SPA admin cookies plus the API URL", () => {
    vi.stubEnv("REFERENCE_ADMIN_COOKIE", "reference-cookie-value");
    vi.stubEnv("AUTH_SECRET", "harness-secret");
    vi.stubEnv("ADMIN_EMAIL", "seed-admin@diu.edu.bd");
    vi.stubEnv("VITE_API_URL", "http://api.example:4000");

    expect(referenceAdminCookie()).toBe("reference-cookie-value");
    const spaCookie = spaAdminCookie();
    expect(spaCookie).toMatch(/^[^.]+\.[^.]+$/);
    const payload = JSON.parse(Buffer.from(spaCookie.split(".")[0], "base64url").toString("utf8"));
    expect(payload).toMatchObject({ email: "seed-admin@diu.edu.bd", role: "SUPER_ADMIN" });
    expect(apiUrl()).toBe("http://api.example:4000");
  });

  it("ships a standalone reference Auth.js cookie printer", () => {
    const script = source("../diu-sec/e2e/print-admin-cookie.mjs");
    expect(script).toContain("AUTH_SECRET");
    expect(script).toContain(".env");
    expect(script).toContain("SUPER_ADMIN");
    expect(script).toContain("authjs.session-token");
  });
});
