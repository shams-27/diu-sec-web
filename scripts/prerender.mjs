import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import process from "node:process";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildHtml, PUBLIC_ROUTES, robotsTxt, seoFor, sitemapXml } from "../src/app/seo.ts";

const dist = join(dirname(fileURLToPath(import.meta.url)), "..", "dist");
const siteUrl = process.env.SITE_URL ?? "http://localhost:5173";

function main() {
  const shell = readFileSync(join(dist, "index.html"), "utf8");
  for (const route of PUBLIC_ROUTES) {
    const target = join(dist, route.path, "index.html");
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, buildHtml(shell, seoFor(route.path), siteUrl));
  }
  writeFileSync(join(dist, "sitemap.xml"), sitemapXml(siteUrl));
  writeFileSync(join(dist, "robots.txt"), robotsTxt(siteUrl));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
