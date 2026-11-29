import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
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

const wing: dto.WingDetailDto = {
  id: "wing-1",
  slug: "competitive-programming",
  name: "Competitive Programming",
  description: "Practice algorithms and represent DIU at contests.",
  responsibilities: ["Run weekly contests", "Mentor freshers", "Host ICPC trials", "Publish solutions"],
  syllabusUrl: "https://example.com/syllabus.pdf",
  roster: [
    { id: "roster-1", memberId: "member-1", name: "Ada Lovelace", batch: "2024", role: "LEAD" },
    { id: "roster-2", memberId: "member-2", name: "Grace Hopper", batch: "2023", role: "CORE" },
    { id: "roster-3", memberId: "member-3", name: "Alan Turing", batch: null, role: "MEMBER" },
  ],
};

const noLead: dto.WingDetailDto = {
  ...wing,
  id: "wing-2",
  slug: "ai-ml",
  name: "AI/ML",
  roster: [],
  responsibilities: [],
  syllabusUrl: null,
};

const wingLead: SessionUser = {
  sub: "lead@diu.edu.bd",
  email: "lead@diu.edu.bd",
  name: "Wing Lead",
  id: "user-1",
  role: "WING_LEAD",
  wingId: "wing-1",
};

const render = (node: ReturnType<typeof createElement>) => renderToStaticMarkup(createElement(MemoryRouter, null, node));

const adminSource = readFileSync("src/features/wings/AdminWingsPage.tsx", "utf8");

describe("wings views", () => {
  it("renders each wing with its responsibilities, lead, core count and detail link", () => {
    const html = render(createElement(WingList, { wings: [wing, noLead] }));

    expect(html).toContain("Competitive Programming");
    expect(html).toContain('href="/wings/competitive-programming"');
    expect(html).toContain("3 members");
    expect(html).toContain("01");
    expect(html).toContain("02");
    expect(html).toContain("Run weekly contests");
    expect(html).toContain("Mentor freshers");
    expect(html).toContain("Host ICPC trials");
    expect(html).not.toContain("Publish solutions");
    expect(html).toContain("Lead · <strong class=\"text-foreground\">Ada Lovelace</strong>");
    expect(html).toContain(" · 1 core");
    expect(html).toContain("View wing");
    expect(html).toContain('class="lucide lucide-arrow-up-right size-4"');
    expect(html).toContain("Lead to be announced");
  });

  it("shows the reference empty state when no wings exist", () => {
    const html = render(createElement(WingList, { wings: [] }));

    expect(html).toContain("No wings have been published yet.");
  });

  it("renders shared loading and error states", async () => {
    const loading = renderToStaticMarkup(createElement(WingsLoadingView));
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
    const errorHtml = renderToStaticMarkup(createElement(WingsErrorView, { message, onRetry: vi.fn() }));
    expect(message).toContain("API request failed: 500");
    expect(errorHtml).toContain("Retry");
  });

  it("uses the reference detail hero, responsibility copy and roster labels", () => {
    const html = render(createElement(WingDetailView, { wing }));

    expect(html).toContain("DIU SEC wing");
    expect(html).toContain("Join this wing");
    expect(html).toContain('href="https://example.com/syllabus.pdf"');
    expect(html).toContain("Wing syllabus ↗");
    expect(html).toContain("What this wing does");
    expect(html).toContain("Wing lead");
    expect(html).toContain("Core members");
    expect(html).toContain("Members");
    expect(html).toContain("Ada Lovelace");
    expect(html).toContain("Batch 2023");
    expect(html).toContain("← All wings");
  });

  it("shows the reference detail empty states", () => {
    const html = render(createElement(WingDetailView, { wing: noLead }));

    expect(html).toContain("Responsibilities will be announced soon.");
    expect(html).toContain("This wing has no roster members yet.");
    expect(html).not.toContain("Wing syllabus ↗");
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
    const foreignWing: dto.WingDetailDto = { ...wing, id: "wing-3", slug: "web-mobile", name: "Web & Mobile Development", roster: [] };
    const html = renderToStaticMarkup(
      createElement(AdminWingsView, { wings: [wing, foreignWing], user: wingLead }),
    );

    for (const field of ["name", "description", "responsibilities", "syllabusUrl", "leadMemberId", "memberId", "role", "decision"]) {
      expect(html).toContain(`name="${field}"`);
    }
    expect(html).toContain("Web &amp; Mobile Development");
    expect(html).toContain("Read only");
  });

  it("uses the reference admin wing copy and roster table", () => {
    expect(adminSource).toContain("Wings &amp; rosters");
    expect(adminSource).toContain("Edit wing details, assign a lead and maintain the core roster.");
    expect(adminSource).toContain("No wings are available to you yet.");

    const html = renderToStaticMarkup(createElement(AdminWingsView, { wings: [wing], user: wingLead }));
    expect(html).toContain("Lead · Ada Lovelace");
    expect(html).toContain("3 roster members");
    expect(html).toContain('<table class="w-full min-w-[560px] text-left text-sm">');
    for (const column of ["Member", "Role", "Update", "Remove"]) {
      expect(html).toContain(`>${column}</th>`);
    }

    const emptyRoster = renderToStaticMarkup(createElement(AdminWingsView, { wings: [noLead], user: wingLead }));
    expect(emptyRoster).toContain("No roster members yet.");
  });

  it("renders admin loading, empty and error states", () => {
    const loading = renderToStaticMarkup(createElement(AdminWingsLoadingView));
    const empty = renderToStaticMarkup(createElement(AdminWingsView, { wings: [], user: wingLead }));
    const error = renderToStaticMarkup(
      createElement(AdminWingsErrorView, { message: "Forbidden", onRetry: vi.fn() }),
    );

    expect(loading).toContain('aria-busy="true"');
    expect(empty).toContain("No wings are available to you yet.");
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
