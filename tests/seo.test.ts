import { describe, expect, it } from "vitest";
import { PUBLIC_ROUTES, seoFor, buildHtml, sitemapXml, robotsTxt } from "../src/app/seo";

describe("public SEO routes", () => {
  it("lists exactly the 14 static module entry paths", () => {
    const paths = PUBLIC_ROUTES.map((route) => route.path);
    const required = [
      "/", "/committee", "/wings", "/events", "/magazine", "/hall-of-fame", "/projects",
      "/verify", "/notices", "/resources", "/partners", "/gallery", "/faq", "/contact",
    ];
    expect(paths).toHaveLength(14);
    expect(new Set(paths).size).toBe(14);
    expect([...paths].sort()).toEqual([...required].sort());
    expect(paths).toContain("/contact");
    expect(paths).not.toContain("/join");
    expect(paths.every((path) => !path.includes(":"))).toBe(true);
    expect(paths.every((path) => !path.startsWith("/admin") && !path.startsWith("/health"))).toBe(true);
    expect(PUBLIC_ROUTES.every((route) => route.title && route.description)).toBe(true);
  });

  it("resolves committee metadata from the shared map", () => {
    expect(seoFor("/committee")).toEqual({
      title: expect.stringContaining("Committee"),
      description: expect.any(String),
      canonical: "/committee",
      ogImage: "/sec_logo.png",
      ogType: "website",
    });
  });

  it("injects metadata into the shell once", () => {
    const shell = '<!doctype html><html><head><title>DIU SEC</title></head><body></body></html>';
    const html = buildHtml(shell, seoFor("/committee"), "https://sec.example");
    expect(html.match(/<head[ >]/g)).toHaveLength(1);
    expect(html.match(/<title>/g)).toHaveLength(1);
    expect(html).toContain("<title>Committee | DIU SEC</title>");
    expect(html).toContain('name="description"');
    expect(html).toContain('rel="canonical" href="https://sec.example/committee"');
    expect(html).toContain('property="og:title"');
    expect(html).toContain('property="og:description"');
    expect(html).toContain('property="og:image" content="https://sec.example/sec_logo.png"');
    expect(html).toContain('property="og:type" content="website"');
    expect(html.match(/og:image/g)).toHaveLength(1);
  });

  it("adds metadata when the shell has a head but no title", () => {
    const html = buildHtml("<html><head></head><body></body></html>", seoFor("/contact"), "https://sec.example");
    expect(html.match(/<head[ >]/g)).toHaveLength(1);
    expect(html).toContain("<title>Contact | DIU SEC</title>");
    expect(html).toContain('rel="canonical" href="https://sec.example/contact"');
  });

  it("emits a sitemap and robots rules without dynamic paths", () => {
    const xml = sitemapXml("https://sec.example");
    expect(xml.match(/<loc>/g)).toHaveLength(14);
    expect(xml).toContain("<loc>https://sec.example/committee</loc>");
    expect(xml).toContain("<loc>https://sec.example/contact</loc>");
    expect(xml).not.toContain("/join");
    expect(xml).not.toMatch(/:slug|:certId|:issueId|\/admin|\/health/);
    const robots = robotsTxt("https://sec.example");
    expect(robots).toContain("Allow: /");
    expect(robots).toContain("Sitemap: https://sec.example/sitemap.xml");
  });
});
