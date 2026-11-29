import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  CommitteeCards,
  CommitteeErrorView,
  CommitteeYearFilter,
  committeeMessageFor,
} from "../src/features/committee/CommitteePage";
import {
  AdminCommitteeForm,
  AdminCommitteeRoster,
  emptyCommitteeForm,
} from "../src/features/committee/AdminCommitteePage";
import { apiGet } from "../src/shared/api/client";
import type { dto } from "../src/shared/contracts";

const session: dto.SessionDto = {
  id: "session-1",
  year: 2026,
  label: "2026 Executive Committee",
  isCurrent: true,
  archived: false,
};

const member: dto.CommitteeMemberDto = {
  id: "member-1",
  sessionId: session.id,
  name: "Ada Lovelace",
  title: "General Secretary",
  batch: "2024",
  photoUrl: null,
  socialLinks: { GitHub: "https://github.com/ada" },
  order: 0,
};

describe("committee views", () => {
  it("marks the selected year in the filter", () => {
    const html = renderToStaticMarkup(
      createElement(CommitteeYearFilter, { years: [2026, 2025], value: "2025" }),
    );

    expect(html).toMatch(/<option value="2025"[^>]*selected/);
    expect(html).not.toMatch(/<option value="2026"[^>]*selected/);
  });

  it("renders an empty message when the payload has no members", () => {
    const html = renderToStaticMarkup(createElement(CommitteeCards, { sessions: [], members: [] }));

    expect(html).toContain("No committee members for this session.");
  });

  it("renders the API failure message and a retry control after a fetch rejection", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("nope", { status: 500 })));
    let message = "";
    try {
      await apiGet("/api/committee");
    } catch (error) {
      message = committeeMessageFor(error, "Could not load the committee");
    } finally {
      vi.unstubAllGlobals();
    }

    const html = renderToStaticMarkup(createElement(CommitteeErrorView, { message, onRetry: vi.fn() }));

    expect(message).toContain("API request failed: 500");
    expect(html).toContain("API request failed: 500");
    expect(html).toContain("Retry");
  });

  it("renders a member's title, batch and social link", () => {
    const html = renderToStaticMarkup(
      createElement(CommitteeCards, { sessions: [session], members: [member] }),
    );

    expect(html).toContain("Ada Lovelace");
    expect(html).toContain("General Secretary");
    expect(html).toContain("2024");
    expect(html).toContain('href="https://github.com/ada"');
  });

  it("exposes admin form fields and a reorder control", () => {
    const form = renderToStaticMarkup(
      createElement(AdminCommitteeForm, {
        sessions: [session],
        values: emptyCommitteeForm,
        onField: vi.fn(),
      }),
    );
    const roster = renderToStaticMarkup(
      createElement(AdminCommitteeRoster, { members: [member], onMove: vi.fn() }),
    );

    for (const name of ["year", "label", "name", "title", "photoUrl"]) {
      expect(form).toContain(`name="${name}"`);
    }
    expect(roster).toContain('aria-label="Move Ada Lovelace up"');
    expect(roster).toContain('aria-label="Move Ada Lovelace down"');
  });
});
