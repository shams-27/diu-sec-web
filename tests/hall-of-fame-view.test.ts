import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  HallOfFameCards,
  HallOfFameCategoryFilter,
  HallOfFameErrorView,
  HallOfFameLoadingView,
  hallOfFameMessageFor,
  hallOfFameUrl,
} from "../src/features/hall-of-fame/HallOfFamePage";
import {
  AdminHallOfFameForm,
  canWriteHallOfFame,
} from "../src/features/hall-of-fame/AdminHallOfFamePage";
import { apiGet } from "../src/shared/api/client";
import type { dto, SessionUser } from "../src/shared/contracts";

const entry: dto.HallOfFameEntryDto = {
  id: "hof-1",
  category: "ICPC",
  title: "ICPC World Finalist",
  personName: "Ada Lovelace",
  year: 2026,
  description: "Reached the ICPC World Finals.",
  imageUrl: "/uploads/hall-of-fame/ada.png",
  verified: true,
  createdAt: "2026-11-20T10:00:00.000Z",
};

const alumni: dto.HallOfFameEntryDto = {
  ...entry,
  id: "hof-2",
  category: "ALUMNI",
  title: "Distinguished alumnus",
  personName: "Grace Hopper",
  year: 2025,
  description: "",
  imageUrl: null,
};

const admin: SessionUser = {
  sub: "admin@diu.edu.bd",
  email: "admin@diu.edu.bd",
  name: "Club President",
  id: "user-1",
  role: "SUPER_ADMIN",
  wingId: null,
};

describe("hall of fame views", () => {
  it("renders loading, empty and retryable error states for the public list", async () => {
    const loading = renderToStaticMarkup(createElement(HallOfFameLoadingView));
    const empty = renderToStaticMarkup(createElement(HallOfFameCards, { entries: [] }));
    expect(loading).toContain('aria-busy="true"');
    expect(loading).toContain("Loading hall of fame…");
    expect(empty).toContain("No verified hall of fame entries have been published yet.");

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("nope", { status: 500 })));
    let message = "";
    try {
      await apiGet("/api/hall-of-fame");
    } catch (error) {
      message = hallOfFameMessageFor(error, "Could not load the hall of fame");
    } finally {
      vi.unstubAllGlobals();
    }
    const errorHtml = renderToStaticMarkup(createElement(HallOfFameErrorView, { message, onRetry: vi.fn() }));
    expect(message).toContain("API request failed: 500");
    expect(errorHtml).toContain("API request failed: 500");
    expect(errorHtml).toContain("Retry");
  });

  it("builds one encoded category query and marks the active chip", () => {
    expect(hallOfFameUrl("")).toBe("/api/hall-of-fame");
    expect(hallOfFameUrl("ICPC")).toBe("/api/hall-of-fame?category=ICPC");

    const chips = renderToStaticMarkup(createElement(HallOfFameCategoryFilter, { value: "GSOC" }));
    expect(chips).toContain('aria-label="Hall of fame categories"');
    expect(chips).toContain('href="/hall-of-fame"');
    expect(chips).toContain('href="/hall-of-fame?category=GSOC" aria-current="page"');
    expect(chips).toContain(">All</a>");
    expect(chips).toContain(">GSOC</a>");
  });

  it("shows verified entries with year, person, title, description and image", () => {
    const html = renderToStaticMarkup(createElement(HallOfFameCards, { entries: [entry, alumni] }));
    expect(html).toContain("2026");
    expect(html).toContain("Ada Lovelace");
    expect(html).toContain("ICPC World Finalist");
    expect(html).toContain("Reached the ICPC World Finals.");
    expect(html).toContain(`src="${entry.imageUrl}"`);
    expect(html).toContain("2025");
    expect(html).toContain("Grace Hopper");
    expect(html).toContain("Distinguished alumnus");
    expect(html).not.toContain("undefined");
    expect(html).toContain('class="card-lift rounded-2xl border border-border bg-card p-5 shadow-sm"');
    expect(html).toContain('class="size-16 shrink-0 rounded-xl border border-border object-cover"');
    expect(html).toContain('>G</span>');
  });

  it("exposes every A-09 editor field and hides the editor from readers", () => {
    const form = renderToStaticMarkup(createElement(AdminHallOfFameForm, { entry }));
    for (const name of ["category", "title", "personName", "year", "description", "image", "imageUrl", "verified"]) {
      expect(form).toContain(`name="${name}"`);
    }
    expect(form).toContain('value="ICPC"');
    expect(form).toMatch(/name="image"[^>]*type="file"|type="file"[^>]*name="image"/);
    expect(form).toMatch(/name="verified"[^>]*checked=""|checked=""[^>]*name="verified"/);
    expect(form).toContain(`value="${entry.imageUrl}"`);

    const unverified = renderToStaticMarkup(
      createElement(AdminHallOfFameForm, { entry: { ...entry, verified: false } }),
    );
    expect(unverified).not.toMatch(/name="verified"[^>]*checked=""|checked=""[^>]*name="verified"/);

    const readOnly = renderToStaticMarkup(createElement(AdminHallOfFameForm, { entry, canWrite: false }));
    expect(readOnly).toContain("Read only");
    expect(readOnly).not.toContain('name="title"');
  });

  it("allows A-09 writers only and denies roleless sessions", () => {
    for (const role of ["SUPER_ADMIN", "GENERAL_SECRETARY", "PUBLICATION_EDITOR"] as const) {
      expect(canWriteHallOfFame({ ...admin, role })).toBe(true);
    }
    expect(canWriteHallOfFame(null)).toBe(false);
    expect(canWriteHallOfFame({ ...admin, role: "WING_LEAD" })).toBe(false);
    expect(canWriteHallOfFame({ ...admin, role: null })).toBe(false);
  });

  it("uses the reference hall of fame hero, category nav and section heading", () => {
    const source = readFileSync("src/features/hall-of-fame/HallOfFamePage.tsx", "utf8");
    expect(source).toContain('eyebrow="Hall of fame"');
    expect(source).toContain('title="Our achievers"');
    expect(source).toContain('verified {entries.length === 1 ? "entry" : "entries"}');
    expect(source).toContain('aria-label="Hall of fame categories"');
    expect(source).toContain("All achievers");
    expect(source).toContain("${category} achievers");
    expect(source).toContain("lg:grid-cols-3");
  });

  it("uses the reference A-09 entry form, table columns and status pills", () => {
    const source = readFileSync("src/features/hall-of-fame/AdminHallOfFamePage.tsx", "utf8");
    for (const text of [
      "Hall of fame curator",
      "Record contest finalists, hackathon champions, GSoC selections and notable alumni.",
      "Add an entry",
      ">Year</th>",
      ">Entry</th>",
      ">Category</th>",
      ">Status</th>",
      ">Edit</th>",
      "entry.verified ? \"Verified\" : \"Pending\"",
      "No hall of fame entries yet.",
      "Edit entry",
      "Save entry",
      "b.year - a.year || a.title.localeCompare(b.title)",
    ]) {
      expect(source).toContain(text);
    }

    const form = renderToStaticMarkup(createElement(AdminHallOfFameForm, { entry }));
    expect(form).toContain("Description (optional)");
    expect(form).toContain("Image URL (optional)");
    expect(form).toContain("Save entry");
  });
});
