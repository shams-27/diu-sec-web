export type SeoRoute = { path: string; title: string; description: string };
export type SeoMeta = {
  title: string;
  description: string;
  canonical: string;
  ogImage: string;
  ogType: string;
};

export const PUBLIC_ROUTES: readonly SeoRoute[] = [
  { path: "/", title: "DIU SEC — Software Engineering Club", description: "Daffodil International University's Software Engineering Club: community, wings, events and opportunities." },
  { path: "/committee", title: "Committee | DIU SEC", description: "Meet the DIU SEC executive committee across sessions, with roles, batches and social links." },
  { path: "/wings", title: "Wings | DIU SEC", description: "Explore the five DIU SEC wings, their leads, core members and responsibilities." },
  { path: "/events", title: "Events & Courses | DIU SEC", description: "Browse DIU SEC hackathons, workshops and courses, and reserve your seat." },
  { path: "/magazine", title: "Magazine | DIU SEC", description: "Read DIU SEC magazine issues and student-written technical articles." },
  { path: "/hall-of-fame", title: "Hall of Fame | DIU SEC", description: "Celebrate DIU SEC contest finalists, hackathon champions, GSoC contributors and alumni." },
  { path: "/projects", title: "Projects | DIU SEC", description: "Discover student-built open-source projects, live demos and contributor teams." },
  { path: "/verify", title: "Verify Certificate | DIU SEC", description: "Verify a DIU SEC certificate by ID and download the credential PDF." },
  { path: "/notices", title: "Notices | DIU SEC", description: "Read pinned recruitment, contest and campus notices from DIU SEC." },
  { path: "/resources", title: "Resources | DIU SEC", description: "Find CP sheets, roadmaps, interview guides and GitHub repositories curated by DIU SEC." },
  { path: "/partners", title: "Partners & Sponsors | DIU SEC", description: "Meet DIU SEC industry partners, sponsors and Department of Software Engineering faculty advisors." },
  { path: "/gallery", title: "Gallery | DIU SEC", description: "Browse photos from DIU SEC orientations, contests and tech fests." },
  { path: "/faq", title: "FAQ | DIU SEC", description: "Answers about DIU SEC membership eligibility, campus labs and ways to get involved." },
  { path: "/contact", title: "Contact | DIU SEC", description: "Contact the DIU SEC team about membership, collaborations and general inquiries." },
];

export function seoFor(path: string): SeoMeta {
  const route = PUBLIC_ROUTES.find((entry) => entry.path === path) ?? {
    path,
    title: "DIU SEC — Software Engineering Club",
    description: "Daffodil International University's Software Engineering Club.",
  };
  return {
    title: route.title,
    description: route.description,
    canonical: route.path,
    ogImage: "/sec_logo.png",
    ogType: "website",
  };
}

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function buildHtml(shell: string, meta: SeoMeta, siteUrl = process.env.SITE_URL ?? "http://localhost:5173"): string {
  const base = siteUrl.replace(/\/+$/, "");
  const title = `<title>${escapeHtml(meta.title)}</title>`;
  const tags = [
    `<meta name="description" content="${escapeHtml(meta.description)}" />`,
    `<link rel="canonical" href="${base}${meta.canonical}" />`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
    `<meta property="og:image" content="${base}${meta.ogImage}" />`,
    `<meta property="og:type" content="${meta.ogType}" />`,
  ].join("\n    ");
  if (/<title>[\s\S]*?<\/title>/i.test(shell)) {
    return shell.replace(/<title>[\s\S]*?<\/title>/i, `${title}\n    ${tags}`);
  }
  return shell.replace(/<head[^>]*>/i, (head) => `${head}\n    ${title}\n    ${tags}`);
}

export function sitemapXml(siteUrl: string): string {
  const base = siteUrl.replace(/\/+$/, "");
  const entries = PUBLIC_ROUTES.map((route) => `  <url><loc>${base}${route.path}</loc></url>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}

export function robotsTxt(siteUrl: string): string {
  const base = siteUrl.replace(/\/+$/, "");
  return `User-agent: *\nAllow: /\nSitemap: ${base}/sitemap.xml\n`;
}
