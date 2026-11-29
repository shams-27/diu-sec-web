import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  WingList,
  WingsErrorView,
  WingsLoadingView,
  wingsMessageFor,
} from "../src/features/wings/WingsPage";
import {
  WingDetailErrorView,
  WingDetailLoadingView,
  WingDetailView,
} from "../src/features/wings/WingDetailPage";
import {
  AdminWingsErrorView,
  AdminWingsLoadingView,
  AdminWingsView,
  adminWingsMessageFor,
} from "../src/features/wings/AdminWingsPage";
import { apiGet, ApiError } from "../src/shared/api/client";
import type { dto, SessionUser } from "../src/shared/contracts";

const wingOptions: dto.WingOptionDto[] = [
  { id: "wing-1", slug: "competitive-programming", name: "Competitive Programming" },
  { id: "wing-2", slug: "web-mobile", name: "Web & Mobile Development" },
  { id: "wing-3", slug: "ai-ml", name: "AI/ML" },
  { id: "wing-4", slug: "cyber-security-devops", name: "Cyber Security &amp; DevOps" },
  { id: "wing-5", slug: "ui-ux", name: "UI/UX" },
];

const detail: dto.WingDetailDto = {
  id: "wing-1",
  slug: "competitive-programming",
  name: "Competitive Programming",
  description: "Practice algorithms and represent DIU at contests.",
  responsibilities: ["Run weekly contests", "Mentor freshers"],
  syllabusUrl: "https://example.com/syllabus.pdf",
  roster: [
    { id: "roster-1", memberId: "member-1", name: "Ada Lovelace", batch: "2024", role: "LEAD" },
    { id: "roster-2", memberId: "member-2", name: "Grace Hopper", batch: null, role: "MEMBER" },
  ],
};

const wingLead: SessionUser = {
  sub: "lead@diu.edu.bd",
  email: "lead@diu.edu.bd",
  name: "Wing Lead",
  id: "user-1",
  role: "WING_LEAD",
  wingId: "wing-1",
};

function countOccurrences(html: string, needle: string): number {
  return html.split(needle).length - 1;
}

describe("wings views", () => {
  it("lists all five seeded wings with detail links", () => {
    const html = renderToStaticMarkup(createElement(WingList, { wings: wingOptions }));

    for (const wing of wingOptions) {
      expect(html).toContain(wing.name.replace("&", "&amp;"));
      expect(html).toContain(`href="/wings/${wing.slug}"`);
    }
    expect(countOccurrences(html, "<li")).toBe(5);
  });

  it("renders shared empty, loading and error states", async () => {
    const empty = renderToStaticMarkup(createElement(WingList, { wings: [] }));
    const loading = renderToStaticMarkup(createElement(WingsLoadingView));
    expect(empty).toContain("No wings are available.");
    expect(loading).toContain('aria-busy="true"');
    expect(loading).toContain("Loading wings…");

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("nope", { status: 500 })));
    let message = "";
    try {
      await apiGet("/api/wings");
    } catch (error) {
      message = wingsMessageFor(error, "Could not load wings");
    } finally {
      vi.unstubAllGlobals();
    }
    const errorHtml = renderToStaticMarkup(
      createElement(WingsErrorView, { message, onRetry: vi.fn() }),
    );
    expect(message).toContain("API request failed: 500");
    expect(errorHtml).toContain("API request failed: 500");
    expect(errorHtml).toContain("Retry");
  });

  it("shows only non-empty roster headings and links a present syllabus", () => {
    const html = renderToStaticMarkup(createElement(WingDetailView, { wing: detail }));

    expect(html).toContain("Competitive Programming");
    expect(html).toContain("Wing lead");
    expect(html).toContain("Ada Lovelace");
    expect(html).toContain("Members");
    expect(html).toContain("Grace Hopper");
    expect(html).not.toContain("Core members");
    expect(html).toContain('href="https://example.com/syllabus.pdf"');
    expect(html).toContain("Run weekly contests");
  });

  it("omits the syllabus link when the wing has none", () => {
    const html = renderToStaticMarkup(
      createElement(WingDetailView, { wing: { ...detail, syllabusUrl: null } }),
    );

    expect(html).not.toContain("Syllabus");
    expect(html).not.toContain("example.com");
  });

  it("renders detail loading and error states", () => {
    const loading = renderToStaticMarkup(createElement(WingDetailLoadingView));
    const error = renderToStaticMarkup(
      createElement(WingDetailErrorView, { message: "Wing not found", onRetry: vi.fn() }),
    );

    expect(loading).toContain('aria-busy="true"');
    expect(loading).toContain("Loading wing…");
    expect(error).toContain("Wing not found");
    expect(error).toContain("Retry");
  });

  it("exposes wing and roster form controls only for a wing the lead owns", () => {
    const foreignWing: dto.WingDetailDto = {
      ...detail,
      id: "wing-2",
      slug: "web-mobile",
      name: "Web & Mobile Development",
      roster: [],
    };
    const html = renderToStaticMarkup(
      createElement(AdminWingsView, { wings: [detail, foreignWing], user: wingLead }),
    );

    for (const field of ["name", "description", "responsibilities", "syllabusUrl", "leadMemberId", "memberId", "role", "decision"]) {
      expect(html).toContain(`name="${field}"`);
      expect(countOccurrences(html, `name="${field}"`)).toBe(1);
    }
    expect(html).toContain("Web &amp; Mobile Development");
    expect(html).toContain("Read only");
    expect(countOccurrences(html, "Read only")).toBe(1);
  });

  it("renders admin loading, empty and error states", () => {
    const loading = renderToStaticMarkup(createElement(AdminWingsLoadingView));
    const empty = renderToStaticMarkup(createElement(AdminWingsView, { wings: [], user: wingLead }));
    const error = renderToStaticMarkup(
      createElement(AdminWingsErrorView, { message: "Forbidden", onRetry: vi.fn() }),
    );

    expect(loading).toContain('aria-busy="true"');
    expect(empty).toContain("No wings available for your account.");
    expect(error).toContain("Forbidden");
    expect(error).toContain("Retry");
  });

  it("uses the API error message for rejected roster writes", () => {
    const error = new ApiError(400, "HTTP_ERROR", "Member not found or not approved");

    expect(adminWingsMessageFor(error, "Could not save the wing")).toBe(
      "Member not found or not approved",
    );
  });
});
