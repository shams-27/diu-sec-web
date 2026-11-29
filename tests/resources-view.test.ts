import { RESOURCE_TYPES } from "@diu-sec/contracts";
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
    for (const type of RESOURCE_TYPES) {
      expect(filter).toContain(`value="${type}"`);
    }
    expect(filter).toContain('value="ROADMAP" aria-pressed="true"');
    expect(filter).toContain('aria-pressed="false"');
    expect(filter).toContain("All");
  });

  it("renders the type pill, tags and a safe external link", () => {
    const html = renderToStaticMarkup(createElement(ResourceList, { resources: [resource, roadmap] }));
    expect(html).toContain(resource.title);
    expect(html).toContain(roadmap.title);
    expect(html).toContain("CP_SHEET");
    expect(html).toContain("ROADMAP");
    expect(html).toContain("Beginner");
    expect(html).toContain(`href="${resource.url}" target="_blank" rel="noreferrer"`);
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
});
