import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import {
  CommitteeErrorView,
  CommitteeMembers,
  CommitteeSessions,
  CommitteeYearFilter,
  committeeMessageFor,
} from "../src/features/committee/CommitteePage";
import {
  AdminCommitteeForm,
  CommitteeReorder,
  emptyCommitteeForm,
} from "../src/features/committee/AdminCommitteePage";
import { apiGet } from "../src/shared/api/client";
import type { dto } from "../src/shared/contracts";

const source = readFileSync("src/features/committee/CommitteePage.tsx", "utf8");
const adminSource = readFileSync("src/features/committee/AdminCommitteePage.tsx", "utf8");
const render = (node: ReturnType<typeof createElement>) => renderToStaticMarkup(createElement(MemoryRouter, null, node));

const session: dto.SessionDto = {
  id: "session-1",
  year: 2026,
  label: "2026 Executive Committee",
  isCurrent: true,
  archived: false,
};
const previous: dto.SessionDto = { id: "session-2", year: 2025, label: "2025 Executive Committee", isCurrent: false, archived: true };

const member: dto.CommitteeMemberDto = {
  id: "member-1",
  sessionId: session.id,
  name: "Ada Lovelace",
  title: "General Secretary",
  batch: "2024",
  photoUrl: null,
  socialLinks: { GitHub: "https://github.com/ada", Email: "mailto:ada@example.com" },
  order: 0,
};

describe("committee views", () => {
  it("uses the reference hero copy", () => {
    expect(source).toContain('eyebrow="Leadership"');
    expect(source).toContain('title="Executive committee"');
    expect(source).toContain(
      "The students who plan the sessions, run the wings and keep every club programme moving. Browse the team by year.",
    );
  });

  it("renders the session filter with the current session selected", () => {
    const html = render(createElement(CommitteeSessions, { sessions: [session, previous], selected: session }));

    expect(html).toContain("Browse sessions");
    expect(html).toContain('aria-label="Committee sessions"');
    expect(html).toContain('href="/committee?year=2026"');
    expect(html).toContain('href="/committee?year=2025"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain("2026 · current");
    expect(html).not.toContain("2025 · current");
    expect(html).toContain("rounded-full border px-4 py-2 text-sm font-medium");
  });

  it("shows the reference empty state when no sessions exist", () => {
    const html = render(createElement(CommitteeSessions, { sessions: [], selected: null }));

    expect(html).toContain("No committee sessions have been published yet.");
  });

  it("renders the selected panel label, roster count and reference card markup", () => {
    const html = render(createElement(CommitteeMembers, { session, members: [member] }));

    expect(html).toContain("2026 Executive Committee (2026)");
    expect(html).toContain("1 member in this panel.");
    expect(html).toContain("stagger-in grid gap-5 sm:grid-cols-2 lg:grid-cols-3");
    expect(html).toContain("card-lift rounded-2xl border border-border bg-card p-5 shadow-sm");
    expect(html).toContain("Batch 2024");
    expect(html).toContain('href="https://github.com/ada"');
    expect(html).toContain("GitHub ↗");
    expect(html).not.toContain("mailto:ada@example.com");
  });

  it("shows the reference empty state for a panel with no members", () => {
    const html = render(createElement(CommitteeMembers, { session, members: [] }));

    expect(html).toContain("No committee members have been added to this session yet.");
  });

  it("keeps the shared API failure message, retry control and admin year filter", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("nope", { status: 500 })));
    let message = "";
    try {
      await apiGet("/api/committee");
    } catch (error) {
      message = committeeMessageFor(error, "Could not load the committee");
    } finally {
      vi.unstubAllGlobals();
    }

    const errorHtml = renderToStaticMarkup(createElement(CommitteeErrorView, { message, onRetry: vi.fn() }));
    expect(message).toContain("API request failed: 500");
    expect(errorHtml).toContain("Retry");

    const filter = renderToStaticMarkup(
      createElement(CommitteeYearFilter, { years: [2026, 2025], value: "2025" }),
    );
    expect(filter).toMatch(/<option value="2025"[^>]*selected/);
  });

  it("exposes admin form fields and a reorder control", () => {
    const form = renderToStaticMarkup(
      createElement(AdminCommitteeForm, {
        sessions: [session],
        values: emptyCommitteeForm,
        onField: vi.fn(),
      }),
    );

    for (const name of ["year", "label", "name", "title", "photoUrl"]) {
      expect(form).toContain(`name="${name}"`);
    }
    expect(adminSource).toContain("Committee &amp; sessions");
    expect(adminSource).toContain("Manage panels, portraits, titles and display order.");
    expect(adminSource).toContain("New session");
    expect(adminSource).toContain("Create session");
  });

  it("renders the reference panel-order drag and arrow controls", () => {
    const roster = renderToStaticMarkup(
      createElement(CommitteeReorder, {
        sessionId: session.id,
        items: [{ id: member.id, name: member.name, title: member.title }],
      }),
    );

    expect(roster).toContain("Panel order");
    expect(roster).toContain("Drag a row or use the arrow buttons (keyboard friendly), then save.");
    expect(roster).toContain("Save order");
    expect(roster).toContain('class="lucide lucide-grip-vertical size-4 shrink-0 text-muted-foreground"');
    expect(roster).toContain('aria-label="Move Ada Lovelace up"');
    expect(roster).toContain('aria-label="Move Ada Lovelace down"');
    expect(roster).toContain('class="lucide lucide-arrow-up size-4"');
    expect(roster).toContain('class="lucide lucide-arrow-down size-4"');
  });

  it("resets panel ids when the selected session's members change", () => {
    expect(adminSource).toContain('const itemIds = items.map((item) => item.id).join(",");');
    expect(adminSource).toContain('setIds(itemIds ? itemIds.split(",") : []);');
    expect(adminSource).toContain("}, [itemIds]);");
    expect(adminSource).toMatch(/<CommitteeReorder\s+key=\{selected\.id\}/);
  });
});
