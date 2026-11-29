import type { Page } from "@playwright/test";
import { SESSION_COOKIE } from "./helpers";
import { apiUrl, spaAdminCookie } from "./visual-cookies";

export interface VisualRoute {
  name: string;
  path: string;
  admin?: boolean;
  prepare?: (page: Page) => Promise<void>;
}

const publicEntries: VisualRoute[] = [
  { name: "home", path: "/" },
  { name: "committee", path: "/committee" },
  { name: "wings", path: "/wings" },
  { name: "events", path: "/events" },
  { name: "magazine", path: "/magazine" },
  { name: "hall-of-fame", path: "/hall-of-fame" },
  { name: "projects", path: "/projects" },
  { name: "join", path: "/join" },
  { name: "verify", path: "/verify" },
  { name: "notices", path: "/notices" },
  { name: "resources", path: "/resources" },
  { name: "partners", path: "/partners" },
  { name: "gallery", path: "/gallery" },
  { name: "faq", path: "/faq" },
  { name: "contact", path: "/contact" },
];

const detailRoutes: VisualRoute[] = [
  { name: "wing-detail", path: "/wings/:slug" },
  { name: "event-detail", path: "/events/:slug" },
  { name: "event-syllabus", path: "/events/:slug", prepare: (page) => page.getByRole("button", { name: "View syllabus" }).click() },
  { name: "magazine-detail", path: "/magazine/:issueId" },
  { name: "verify-detail", path: "/verify/:certId" },
  { name: "member-card", path: "/join/:memberId" },
];

const adminRoutes: VisualRoute[] = [
  { name: "admin-dashboard", path: "/admin", admin: true },
  { name: "admin-members", path: "/admin/members", admin: true },
  { name: "admin-committee", path: "/admin/committee", admin: true },
  { name: "admin-wings", path: "/admin/wings", admin: true },
  { name: "admin-events", path: "/admin/events", admin: true },
  { name: "admin-event-detail", path: "/admin/events/:id", admin: true },
  { name: "admin-event-checkin", path: "/admin/events/:id/checkin", admin: true },
  { name: "admin-certificates", path: "/admin/certificates", admin: true },
  { name: "admin-magazine", path: "/admin/magazine", admin: true },
  { name: "admin-projects", path: "/admin/projects", admin: true },
  { name: "admin-hall-of-fame", path: "/admin/hall-of-fame", admin: true },
  { name: "admin-notices", path: "/admin/notices", admin: true },
  { name: "admin-resources", path: "/admin/resources", admin: true },
  { name: "admin-sponsors", path: "/admin/sponsors", admin: true },
  { name: "admin-gallery", path: "/admin/gallery", admin: true },
  { name: "admin-access", path: "/admin/access", admin: true },
  { name: "admin-audit", path: "/admin/audit", admin: true },
];

const overlayRoutes: VisualRoute[] = [
  { name: "nav-drawer", path: "/", prepare: (page) => page.getByRole("button", { name: "Menu" }).click() },
  { name: "gallery-lightbox", path: "/gallery", prepare: (page) => page.getByRole("button", { name: / photos$/ }).first().click() },
];

export const visualRoutes: VisualRoute[] = [...publicEntries, ...detailRoutes, ...adminRoutes, ...overlayRoutes];

async function getJson(path: string, admin = false): Promise<unknown> {
  const response = await fetch(`${apiUrl()}${path}`, {
    headers: admin ? { cookie: `${SESSION_COOKIE}=${spaAdminCookie()}` } : undefined,
  });
  if (!response.ok) throw new Error(`${path} returned ${response.status}`);
  return response.json();
}

function rows(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? (value as Record<string, unknown>[]) : [];
}

async function firstValue(path: string, listKey: string | null, field: string, admin = false): Promise<string> {
  const data = await getJson(path, admin);
  const list = listKey ? (data as Record<string, unknown>)[listKey] : data;
  const value = rows(list)[0]?.[field];
  if (typeof value !== "string" || !value) throw new Error(`No ${field} available from ${path}`);
  return value;
}

/** e2e throwaway events have no syllabus; the dialog route needs a seeded record. */
async function eventWithSyllabus(): Promise<string> {
  const data = await getJson("/api/events?tab=upcoming");
  const event = rows((data as { events?: unknown }).events).find((item) => {
    const syllabus = item.syllabus;
    return typeof syllabus === "object" && syllabus !== null && Object.keys(syllabus).length > 0;
  });
  const slug = event?.slug;
  if (typeof slug !== "string" || !slug) throw new Error("No event with a syllabus is available from /api/events");
  return slug;
}

const resolved = new Map<string, Promise<string>>();

/** Detail URLs come from the seeded API so reference and SPA screenshots use the same record. */
export function resolveVisualPath(path: string): Promise<string> {
  const cached = resolved.get(path);
  if (cached) return cached;
  const pending = (async () => {
    let value: string | null = null;
    if (path === "/wings/:slug") value = await firstValue("/api/wings", "wings", "slug");
    else if (path === "/events/:slug") value = await eventWithSyllabus();
    else if (path === "/magazine/:issueId") value = await firstValue("/api/magazine", "issues", "id");
    else if (path === "/verify/:certId") value = await firstValue("/api/admin/certificates", null, "certId", true);
    else if (path === "/join/:memberId") value = await firstValue("/api/admin/members", "members", "id", true);
    else if (path.startsWith("/admin/events/:id")) value = await firstValue("/api/admin/events", "events", "id", true);
    return value ? path.replace(/:[^/]+/, value) : path;
  })();
  resolved.set(path, pending);
  return pending;
}
