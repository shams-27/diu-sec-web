import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  ProjectList,
  ProjectTagFilter,
  ProjectsErrorView,
  ProjectsLoadingView,
  projectsMessageFor,
  projectsUrl,
} from "../src/features/projects/ProjectsPage";
import {
  AdminProjectForm,
  AdminProjectReviewForm,
  canWriteProjects,
} from "../src/features/projects/AdminProjectsPage";
import { apiGet } from "../src/shared/api/client";
import type { dto, SessionUser } from "../src/shared/contracts";

const project: dto.ProjectDto = {
  id: "project-1",
  title: "DIU SEC portal",
  description: "The club website built by students.",
  githubUrl: "https://github.com/diu-sec/portal",
  demoUrl: null,
  techStack: ["React", "TypeScript"],
  contributors: ["Ada Lovelace", "Grace Hopper"],
  tags: ["web"],
  status: "APPROVED",
  featured: false,
  createdAt: "2026-11-20T10:00:00.000Z",
};

const featured: dto.ProjectDto = {
  ...project,
  id: "project-2",
  title: "Competitive programming sheet",
  demoUrl: "https://demo.example.org/cp-sheet",
  featured: true,
};

const admin: SessionUser = {
  sub: "admin@diu.edu.bd",
  email: "admin@diu.edu.bd",
  name: "Club President",
  id: "user-1",
  role: "SUPER_ADMIN",
  wingId: null,
};

describe("projects views", () => {
  it("renders loading, empty and retryable error states for the public list", async () => {
    const loading = renderToStaticMarkup(createElement(ProjectsLoadingView));
    const empty = renderToStaticMarkup(createElement(ProjectList, { projects: [] }));
    expect(loading).toContain('aria-busy="true"');
    expect(loading).toContain("Loading projects…");
    expect(empty).toContain("No approved projects have been published yet.");

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("nope", { status: 500 })));
    let message = "";
    try {
      await apiGet("/api/projects");
    } catch (error) {
      message = projectsMessageFor(error, "Could not load projects");
    } finally {
      vi.unstubAllGlobals();
    }
    const errorHtml = renderToStaticMarkup(createElement(ProjectsErrorView, { message, onRetry: vi.fn() }));
    expect(message).toContain("API request failed: 500");
    expect(errorHtml).toContain("API request failed: 500");
    expect(errorHtml).toContain("Retry");
  });

  it("filters the public list with one encoded tag parameter", () => {
    expect(projectsUrl("")).toBe("/api/projects");
    expect(projectsUrl("React")).toBe("/api/projects?tag=React");
    expect(projectsUrl("C++ & AI")).toBe("/api/projects?tag=C%2B%2B%20%26%20AI");

    const filter = renderToStaticMarkup(createElement(ProjectTagFilter, { tags: ["React", "web"], tag: "React" }));
    expect(filter).toContain('aria-label="Project tags"');
    expect(filter).toContain('href="/projects"');
    expect(filter).toContain('href="/projects?tag=React" aria-current="page"');
    expect(filter).toContain(">All</a>");
    expect(filter).toContain(">web</a>");
    expect(filter).not.toContain('name="tag"');
  });

  it("marks featured projects and links GitHub, demo and contributors", () => {
    const html = renderToStaticMarkup(createElement(ProjectList, { projects: [project, featured] }));
    expect(html.match(/Featured/g)).toHaveLength(1);
    expect(html).toContain(`href="${project.githubUrl}"`);
    expect(html).toContain(`href="${featured.demoUrl}"`);
    expect(html.match(/Live demo/g)).toHaveLength(1);
    expect(html).toContain("Ada Lovelace");
    expect(html).toContain("Grace Hopper");
    expect(html).toContain(project.title);
    expect(html).toContain(featured.title);
    expect(html).toContain('class="card-lift rounded-2xl border border-border bg-card p-5 shadow-sm"');
    expect(html).toContain("Source code");
    expect(html).toContain("By Ada Lovelace, Grace Hopper");
  });

  it("exposes every editor field and hides the editor from readers", () => {
    const form = renderToStaticMarkup(createElement(AdminProjectForm, { project: { ...project, featured: true } }));
    for (const name of [
      "title",
      "description",
      "githubUrl",
      "demoUrl",
      "techStack",
      "contributors",
      "tags",
      "status",
      "featured",
    ]) {
      expect(form).toContain(`name="${name}"`);
    }
    expect(form).toContain(`value="${project.githubUrl}"`);
    expect(form).toContain("React\nTypeScript");
    expect(form).toContain("Ada Lovelace\nGrace Hopper");
    expect(form).toContain('value="APPROVED"');
    expect(form).toMatch(/name="featured"[^>]*checked=""|checked=""[^>]*name="featured"/);

    const readOnly = renderToStaticMarkup(createElement(AdminProjectForm, { project, canWrite: false }));
    expect(readOnly).toContain("Read only");
    expect(readOnly).not.toContain('name="title"');
  });

  it("exposes review decision buttons with a featured control", () => {
    const html = renderToStaticMarkup(createElement(AdminProjectReviewForm, { project }));
    expect(html).toMatch(/name="decision"[^>]*value="APPROVE"|value="APPROVE"[^>]*name="decision"/);
    expect(html).toMatch(/name="decision"[^>]*value="REJECT"|value="REJECT"[^>]*name="decision"/);
    expect(html).toContain('name="featured"');
    expect(html).toContain("Approve");
    expect(html).toContain("Reject");

    const readOnly = renderToStaticMarkup(createElement(AdminProjectReviewForm, { project, canWrite: false }));
    expect(readOnly).toContain("Read only");
    expect(readOnly).not.toContain('name="decision"');
  });

  it("allows all four admin roles to write projects but denies roleless sessions", () => {
    for (const role of ["SUPER_ADMIN", "GENERAL_SECRETARY", "WING_LEAD", "PUBLICATION_EDITOR"] as const) {
      expect(canWriteProjects({ ...admin, role })).toBe(true);
    }
    expect(canWriteProjects(null)).toBe(false);
    expect(canWriteProjects({ ...admin, role: null })).toBe(false);
  });

  it("uses the reference projects hero, tag nav and empty/filter copy", () => {
    const source = readFileSync("src/features/projects/ProjectsPage.tsx", "utf8");
    expect(source).toContain('eyebrow="Built by SEC"');
    expect(source).toContain('title="Projects"');
    expect(source).toContain('aria-label="Project tags"');
    expect(source).toContain("Featured and recent projects");
    expect(source).toContain("Projects tagged ${tag}");
    expect(source).toContain("No approved projects have been published yet. Check back soon.");
  });

  it("uses the reference A-08 project table and moderation controls", () => {
    const adminSource = readFileSync("src/features/projects/AdminProjectsPage.tsx", "utf8");
    for (const text of [
      "Project moderation",
      "Review club projects, verify GitHub links and feature the best work.",
      "Add a project",
      ">Project</th>",
      ">Tech stack</th>",
      ">Status</th>",
      ">Actions</th>",
      "Edit details",
      "No projects submitted yet.",
      ">Featured</span>",
      "Number(b.featured) - Number(a.featured) || b.createdAt.localeCompare(a.createdAt)",
    ]) {
      expect(adminSource).toContain(text);
    }

    const review = renderToStaticMarkup(createElement(AdminProjectReviewForm, { project }));
    expect(review).toContain(">Featured</label>");
    expect(review).toContain(">Approve</button>");
    expect(review).toContain(">Reject</button>");
  });
});
