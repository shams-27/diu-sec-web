import { RESOURCE_TYPES } from "@diu-sec/contracts";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  ResourceList,
  ResourceTypeFilter,
  ResourcesErrorView,
  ResourcesLoadingView,
  resourcesMessageFor,
  resourcesUrl,
} from "../src/features/resources/ResourcesPage";
import {
  AdminResourceEditButton,
  AdminResourceForm,
  canWriteResources,
  resourceTagsFrom,
} from "../src/features/resources/AdminResourcesPage";
import { apiGet } from "../src/shared/api/client";
import type { dto, SessionUser } from "../src/shared/contracts";

const resource: dto.ResourceDto = {
  id: "resource-1",
  type: "CP_SHEET",
  title: "Competitive programming sheet",
  url: "https://example.org/cp-sheet",
  tags: ["cp", "Beginner"],
  createdAt: "2026-11-20T10:00:00.000Z",
};

const roadmap: dto.ResourceDto = {
  ...resource,
  id: "resource-2",
  type: "ROADMAP",
  title: "Fresher roadmap",
  url: "https://example.org/roadmap",
  tags: ["Roadmap"],
};

const admin: SessionUser = {
  sub: "admin@diu.edu.bd",
  email: "admin@diu.edu.bd",
  name: "Club President",
  id: "user-1",
  role: "SUPER_ADMIN",
  wingId: null,
};

describe("resources views", () => {
  it("renders loading, empty and retryable error states", async () => {
    const loading = renderToStaticMarkup(createElement(ResourcesLoadingView));
    const empty = renderToStaticMarkup(createElement(ResourceList, { resources: [] }));
    expect(loading).toContain('aria-busy="true"');
    expect(loading).toContain("Loading resources…");
    expect(empty).toContain("No resources have been published yet.");

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("nope", { status: 500 })));
    let message = "";
    try {
      await apiGet("/api/resources");
    } catch (error) {
      message = resourcesMessageFor(error, "Could not load resources");
    } finally {
      vi.unstubAllGlobals();
    }
    const errorHtml = renderToStaticMarkup(createElement(ResourcesErrorView, { message, onRetry: vi.fn() }));
    expect(message).toContain("API request failed: 500");
    expect(errorHtml).toContain("API request failed: 500");
    expect(errorHtml).toContain("Retry");
  });

  it("builds the filter URL and marks the selected type chip", () => {
    expect(resourcesUrl("")).toBe("/api/resources");
    expect(resourcesUrl(" ROADMAP ")).toBe("/api/resources?type=ROADMAP");

    const filter = renderToStaticMarkup(createElement(ResourceTypeFilter, { value: "ROADMAP" }));
    expect(filter).toContain('aria-label="Resource types"');
    expect(filter).toContain('href="/resources"');
    for (const type of RESOURCE_TYPES) {
      expect(filter).toContain(`href="/resources?type=${type}"`);
    }
    expect(filter).toContain('href="/resources?type=ROADMAP" aria-current="page"');
    expect(filter).toContain(">All</a>");
  });

  it("renders the type pill, tags and a safe external link", () => {
    const html = renderToStaticMarkup(createElement(ResourceList, { resources: [resource, roadmap] }));
    expect(html).toContain(resource.title);
    expect(html).toContain(roadmap.title);
    expect(html).toContain("CP_SHEET");
    expect(html).toContain("ROADMAP");
    expect(html).toContain("Beginner");
    expect(html).toContain(`href="${resource.url}" target="_blank" rel="noreferrer"`);
    expect(html).toContain(`<span class="break-all">${resource.url}</span>`);
    expect(html).toContain('class="card-lift rounded-2xl border border-border bg-card p-5 shadow-sm"');
    expect(html).toContain("<svg");
  });

  it("orders resources by enum type then title like the reference page", () => {
    const html = renderToStaticMarkup(
      createElement(ResourceList, {
        resources: [
          { ...resource, id: "1", type: "INTERVIEW_GUIDE", title: "Guide", url: "https://github.com/diu-sec/guide" },
          { ...resource, id: "2", title: "Z sheet", url: "https://github.com/diu-sec/z" },
          { ...resource, id: "3", title: "A sheet", url: "https://github.com/diu-sec/a" },
        ],
      }),
    );
    expect(html.indexOf("A sheet")).toBeLessThan(html.indexOf("Z sheet"));
    expect(html.indexOf("Z sheet")).toBeLessThan(html.indexOf("Guide"));
  });

  it("exposes the editor fields with a hidden id and gates them by role", () => {
    const form = renderToStaticMarkup(createElement(AdminResourceForm, { resource }));
    for (const name of ["type", "title", "url", "tags"]) {
      expect(form).toContain(`name="${name}"`);
    }
    expect(form).toContain('type="hidden" name="id"');
    expect(form).toContain(`value="${resource.id}"`);
    expect(form).toContain(`value="${resource.type}"`);
    expect(form).toContain(`value="${resource.url}"`);
    expect(form).toContain("cp\nBeginner");

    const readOnly = renderToStaticMarkup(createElement(AdminResourceForm, { resource, canWrite: false }));
    expect(readOnly).toContain("Read only");
    expect(readOnly).not.toContain('name="title"');

    expect(canWriteResources(null)).toBe(false);
    expect(canWriteResources(admin)).toBe(true);
    expect(canWriteResources({ ...admin, role: "GENERAL_SECRETARY" })).toBe(true);
    expect(canWriteResources({ ...admin, role: "WING_LEAD" })).toBe(true);
    expect(canWriteResources({ ...admin, role: "PUBLICATION_EDITOR" })).toBe(false);
    expect(canWriteResources({ ...admin, role: null })).toBe(false);
  });

  it("converts textarea lines into trimmed tags without blanks", () => {
    expect(resourceTagsFrom(" cp \n\n Beginner \r\n")).toEqual(["cp", "Beginner"]);
    expect(resourceTagsFrom("")).toEqual([]);
    expect(resourceTagsFrom("React")).toEqual(["React"]);
  });

  it("names each admin Edit button after its resource", () => {
    const html = renderToStaticMarkup(createElement(AdminResourceEditButton, { resource, onEdit: vi.fn() }));
    expect(html).toContain(`aria-label="Edit ${resource.title}"`);
    expect(html).toContain(">Edit</button>");
  });

  it("uses the reference resources hero, type nav and section heading", () => {
    const source = readFileSync("src/features/resources/ResourcesPage.tsx", "utf8");
    expect(source).toContain('eyebrow="Learn together"');
    expect(source).toContain('title="Resources"');
    expect(source).toContain('aria-label="Resource types"');
    expect(source).toContain("All resources");
    expect(source).toContain("${type} resources");
    expect(source).toContain("No resources have been added yet. Check back soon.");
  });

  it("uses the reference A-11 resource form, table and link copy", () => {
    const source = readFileSync("src/features/resources/AdminResourcesPage.tsx", "utf8");
    for (const text of [
      "Curate CP sheets, roadmaps, GitHub repos and interview guides for members.",
      "Add a resource",
      "Published resources",
      ">Resource</th>",
      ">Type</th>",
      ">Tags</th>",
      ">Edit</th>",
      "Open link",
      "No resources yet. Add the first one above.",
      "Edit resource",
      "Save resource",
      "RESOURCE_TYPES.indexOf(a.type) - RESOURCE_TYPES.indexOf(b.type)",
      "a.title.localeCompare(b.title)",
    ]) {
      expect(source).toContain(text);
    }

    const form = renderToStaticMarkup(createElement(AdminResourceForm, { resource }));
    expect(form).toContain("Tags (one per line)");
    expect(form).toContain("Save resource");
  });
});
