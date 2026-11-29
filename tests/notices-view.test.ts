import { NOTICE_CATEGORIES } from "@diu-sec/contracts";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  NoticeCategoryFilter,
  NoticeList,
  NoticesErrorView,
  NoticesLoadingView,
  noticesMessageFor,
  noticesUrl,
} from "../src/features/notices/NoticesPage";
import { AdminNoticeEditButton, AdminNoticeForm, canWriteNotices } from "../src/features/notices/AdminNoticesPage";
import { apiGet } from "../src/shared/api/client";
import type { dto, SessionUser } from "../src/shared/contracts";

const pinned: dto.NoticeDto = {
  id: "notice-1",
  title: "Recruitment drive",
  body: "Applications are open for the spring intake.",
  pinned: true,
  publishAt: "2026-11-20T10:00:00.000Z",
  expireAt: null,
  category: "RECRUITMENT",
  createdAt: "2026-11-19T10:00:00.000Z",
};

const regular: dto.NoticeDto = {
  ...pinned,
  id: "notice-2",
  title: "Campus meetup",
  body: "Join us in the SWE lab at 4pm.",
  pinned: false,
  category: "CAMPUS",
};

const editor: SessionUser = {
  sub: "editor@diu.edu.bd",
  email: "editor@diu.edu.bd",
  name: "Publication Editor",
  id: "user-1",
  role: "PUBLICATION_EDITOR",
  wingId: null,
};

describe("notices views", () => {
  it("renders loading, empty and retryable error states", async () => {
    const loading = renderToStaticMarkup(createElement(NoticesLoadingView));
    const empty = renderToStaticMarkup(createElement(NoticeList, { notices: [] }));
    expect(loading).toContain('aria-busy="true"');
    expect(loading).toContain("Loading notices…");
    expect(empty).toContain("There are no active notices in this category. Check back soon.");

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("nope", { status: 500 })));
    let message = "";
    try {
      await apiGet("/api/notices");
    } catch (error) {
      message = noticesMessageFor(error, "Could not load the notices");
    } finally {
      vi.unstubAllGlobals();
    }
    const errorHtml = renderToStaticMarkup(createElement(NoticesErrorView, { message, onRetry: vi.fn() }));
    expect(message).toContain("API request failed: 500");
    expect(errorHtml).toContain("API request failed: 500");
    expect(errorHtml).toContain("Retry");
  });

  it("keeps pinned notices first and builds the category filter URL", () => {
    const html = renderToStaticMarkup(createElement(NoticeList, { notices: [pinned, regular] }));
    expect(html.indexOf(pinned.title)).toBeLessThan(html.indexOf(regular.title));
    expect(html).toContain("Pinned");
    expect(html).toContain("RECRUITMENT");
    expect(html).toContain(pinned.body);
    expect(html).toContain("Published 20 Nov 2026");
    expect(html).toContain('class="card-lift rounded-2xl border border-border bg-card p-5 shadow-sm"');
    expect(html).toContain('<svg');

    expect(noticesUrl("")).toBe("/api/notices");
    expect(noticesUrl(" CAMPUS ")).toBe("/api/notices?category=CAMPUS");

    const filter = renderToStaticMarkup(createElement(NoticeCategoryFilter, { value: "CAMPUS" }));
    expect(filter).toContain('aria-label="Notice categories"');
    expect(filter).toContain('href="/notices"');
    for (const category of NOTICE_CATEGORIES) {
      expect(filter).toContain(`href="/notices?category=${category}"`);
    }
    expect(filter).toContain('href="/notices?category=CAMPUS" aria-current="page"');
    expect(filter).not.toContain('aria-pressed');
  });

  it("renders the live notices supplied by the API without a second client-clock filter", () => {
    const html = renderToStaticMarkup(createElement(NoticeList, { notices: [pinned, regular] }));
    expect(html).toContain(pinned.title);
    expect(html).toContain(regular.title);
    expect(html.indexOf(pinned.title)).toBeLessThan(html.indexOf(regular.title));
  });

  it("names each admin notice Edit button after its notice", () => {
    const html = renderToStaticMarkup(createElement(AdminNoticeEditButton, { notice: regular, onEdit: vi.fn() }));
    expect(html).toContain('aria-label="Edit Campus meetup"');
    expect(html).toContain(">Edit</button>");
  });

  it("exposes the notice editor fields and gates them by role", () => {
    const form = renderToStaticMarkup(createElement(AdminNoticeForm, { notice: pinned }));
    for (const name of ["title", "body", "category", "pinned", "publishAt", "expireAt"]) {
      expect(form).toContain(`name="${name}"`);
    }
    expect(form).toMatch(/name="publishAt"[^>]*value="2026-11-20T10:00"/);
    expect(form).toContain(`value="${pinned.category}"`);
    expect(form).toContain("Pin to top");

    const readOnly = renderToStaticMarkup(createElement(AdminNoticeForm, { notice: pinned, canWrite: false }));
    expect(readOnly).toContain("Read only");
    expect(readOnly).not.toContain('name="title"');

    expect(canWriteNotices(null)).toBe(false);
    expect(canWriteNotices(editor)).toBe(true);
    expect(canWriteNotices({ ...editor, role: "WING_LEAD" })).toBe(false);
  });

  it("uses the reference notices hero, category nav and section heading", () => {
    const source = readFileSync("src/features/notices/NoticesPage.tsx", "utf8");
    expect(source).toContain('eyebrow="Stay informed"');
    expect(source).toContain('title="Notices"');
    expect(source).toContain('aria-label="Notice categories"');
    expect(source).toContain("Latest notices");
    expect(source).toContain("${category} notices");
    expect(source).toContain("There are no active notices in this category. Check back soon.");
  });

  it("uses the reference A-10 notice form, table and schedule pills", () => {
    const source = readFileSync("src/features/notices/AdminNoticesPage.tsx", "utf8");
    for (const text of [
      "Notice board",
      "Publish, pin, schedule and expire club announcements.",
      "New notice",
      "Publish notice",
      "All notices",
      ">Notice</th>",
      ">Category</th>",
      ">Status</th>",
      ">Schedule</th>",
      ">Edit</th>",
      "\"Scheduled\"",
      "\"Expired\"",
      "\"Live\"",
      "From ",
      "To ",
      "No notices yet. Publish the first one above.",
      "Edit notice",
      "Save notice",
    ]) {
      expect(source).toContain(text);
    }

    const form = renderToStaticMarkup(createElement(AdminNoticeForm, { notice: pinned }));
    expect(form).toContain("Publish at (UTC)");
    expect(form).toContain("Expire at (UTC, optional)");
    expect(form).toContain("Pin to top");
    expect(form).toContain("Save notice");
  });
});
