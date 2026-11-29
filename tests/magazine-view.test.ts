import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  MagazineErrorView,
  MagazineIssueList,
  MagazineLoadingView,
  magazineMessageFor,
} from "../src/features/magazine/MagazinePage";
import {
  MagazineIssueDetailView,
  MagazineIssueErrorView,
  MagazineIssueLoadingView,
  splitArticleBody,
} from "../src/features/magazine/MagazineIssuePage";
import {
  AdminArticleModerationForm,
  AdminMagazineIssueForm,
  canWriteMagazine,
  fileToDataUrl,
  moderationPayload,
} from "../src/features/magazine/AdminMagazinePage";
import { apiGet } from "../src/shared/api/client";
import type { dto, SessionUser } from "../src/shared/contracts";

const issue: dto.MagazineIssueDto = {
  id: "issue-1",
  number: 7,
  title: "SEC Magazine 2026",
  pdfUrl: "/uploads/magazine-7.pdf",
  coverUrl: "/uploads/cover-7.png",
  featured: true,
  publishedAt: "2026-11-20T10:00:00.000Z",
};

const article: dto.MagazineArticleDto = {
  id: "article-1",
  issueId: issue.id,
  title: "Getting into competitive programming",
  body: "First paragraph.\n\nSecond paragraph.\n\n\nThird paragraph.",
  authorName: "Ada Lovelace",
  status: "APPROVED",
  createdAt: "2026-11-19T10:00:00.000Z",
};

const editor: SessionUser = {
  sub: "editor@diu.edu.bd",
  email: "editor@diu.edu.bd",
  name: "Publication Editor",
  id: "user-1",
  role: "PUBLICATION_EDITOR",
  wingId: null,
};

describe("magazine views", () => {
  it("renders loading, empty and retryable error states for the issue list", async () => {
    const loading = renderToStaticMarkup(createElement(MagazineLoadingView));
    const empty = renderToStaticMarkup(createElement(MagazineIssueList, { issues: [] }));
    expect(loading).toContain('aria-busy="true"');
    expect(loading).toContain("Loading magazine…");
    expect(empty).toContain("No magazine issues have been published yet. Check back soon.");

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("nope", { status: 500 })));
    let message = "";
    try {
      await apiGet("/api/magazine");
    } catch (error) {
      message = magazineMessageFor(error, "Could not load the magazine");
    } finally {
      vi.unstubAllGlobals();
    }
    const errorHtml = renderToStaticMarkup(createElement(MagazineErrorView, { message, onRetry: vi.fn() }));
    expect(message).toContain("API request failed: 500");
    expect(errorHtml).toContain("API request failed: 500");
    expect(errorHtml).toContain("Retry");
  });

  it("marks featured issues and links each card to its detail page", () => {
    const html = renderToStaticMarkup(
      createElement(MagazineIssueList, { issues: [issue, { ...issue, id: "issue-2", number: 6, featured: false }] }),
    );

    expect(html).toContain("Featured");
    expect(html).toContain(`href="/magazine/${issue.id}"`);
    expect(html).toContain("Issue 7");
    expect(html.match(/Featured/g)).toHaveLength(1);
  });

  it("splits article bodies on blank lines and links the issue PDF", () => {
    expect(splitArticleBody(article.body)).toEqual([
      "First paragraph.",
      "Second paragraph.",
      "Third paragraph.",
    ]);

    const html = renderToStaticMarkup(
      createElement(MagazineIssueDetailView, { issue: { ...issue, articles: [article] } }),
    );
    expect(html).toContain(`href="${issue.pdfUrl}"`);
    expect(html).toContain("Download issue PDF");
    expect(html).toContain("First paragraph.");
    expect(html).toContain("Second paragraph.");
    expect(html).toContain("Third paragraph.");
    expect(html).toContain(article.authorName);
    expect(html).toContain('href="/magazine"');

    const empty = renderToStaticMarkup(
      createElement(MagazineIssueDetailView, { issue: { ...issue, articles: [] } }),
    );
    expect(empty).toContain("Articles for this issue are being prepared. You can still download the full PDF above.");
  });

  it("renders issue detail loading and error states", () => {
    const loading = renderToStaticMarkup(createElement(MagazineIssueLoadingView));
    const error = renderToStaticMarkup(
      createElement(MagazineIssueErrorView, { message: "Magazine issue not found", onRetry: vi.fn() }),
    );
    expect(loading).toContain('aria-busy="true"');
    expect(loading).toContain("Loading issue…");
    expect(error).toContain("Magazine issue not found");
    expect(error).toContain("Retry");
  });

  it("exposes the issue editor fields and hides them from readers", () => {
    const form = renderToStaticMarkup(createElement(AdminMagazineIssueForm, { issue }));
    for (const name of ["number", "title", "pdf", "cover", "featured", "publishedAt"]) {
      expect(form).toContain(`name="${name}"`);
    }
    expect(form).toMatch(/name="pdf"[^>]*type="file"|type="file"[^>]*name="pdf"/);
    expect(form).toMatch(/name="publishedAt"[^>]*value="2026-11-20T10:00"/);

    const readOnly = renderToStaticMarkup(createElement(AdminMagazineIssueForm, { issue, canWrite: false }));
    expect(readOnly).toContain("Read only");
    expect(readOnly).not.toContain('name="number"');
  });

  it("exposes the moderation fields and gates them by role", () => {
    const form = renderToStaticMarkup(
      createElement(AdminArticleModerationForm, { article, issues: [issue], onSubmit: vi.fn() }),
    );
    for (const name of ["decision", "issueId", "title", "body"]) {
      expect(form).toContain(`name="${name}"`);
    }
    expect(form).toContain('value="APPROVE"');
    expect(form).toContain(`value="${issue.id}"`);
    expect(form).toContain(article.title);
    expect(form).toContain(article.body);

    const readOnly = renderToStaticMarkup(
      createElement(AdminArticleModerationForm, { article, issues: [issue], canWrite: false }),
    );
    expect(readOnly).toContain("Read only");
    expect(canWriteMagazine(null)).toBe(false);
    expect(canWriteMagazine(editor)).toBe(true);
    expect(canWriteMagazine({ ...editor, role: "WING_LEAD" })).toBe(false);
  });

  it("sends only the decision for an unchanged REJECT moderation form", () => {
    const values = new FormData();
    values.set("decision", "REJECT");
    values.set("issueId", issue.id);
    values.set("title", article.title);
    values.set("body", article.body);

    expect(moderationPayload(values, article)).toEqual({ decision: "REJECT" });

    values.set("decision", "APPROVE");
    values.set("title", "Edited title");
    expect(moderationPayload(values, article)).toEqual({
      decision: "APPROVE",
      issueId: issue.id,
      title: "Edited title",
    });
  });

  it("reads selected files as base64 data URLs for the PDF and cover fields", async () => {
    class FakeFileReader {
      result: string | null = null;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      error: Error | null = null;
      readAsDataURL(): void {
        this.result = "data:application/pdf;base64,AAAA";
        this.onload?.();
      }
    }
    vi.stubGlobal("FileReader", FakeFileReader);
    const dataUrl = await fileToDataUrl({ name: "issue.pdf" } as File);
    vi.unstubAllGlobals();

    expect(dataUrl).toBe("data:application/pdf;base64,AAAA");
  });

  it("uses the reference magazine hero, issue cards and article layout", () => {
    const source = readFileSync("src/features/magazine/MagazinePage.tsx", "utf8");
    expect(source).toContain('eyebrow="Publications"');
    expect(source).toContain('title="DIU SEC magazine"');
    expect(source).toContain("All issues");
    expect(source).toContain("Read this issue →");
    expect(source).toContain("lg:grid-cols-3");

    const detailSource = readFileSync("src/features/magazine/MagazineIssuePage.tsx", "utf8");
    expect(detailSource).toContain("Download issue PDF");
    expect(detailSource).toContain("Published ");
    expect(detailSource).toContain("In this issue");

    const html = renderToStaticMarkup(
      createElement(MagazineIssueDetailView, { issue: { ...issue, articles: [article] } }),
    );
    expect(html).toContain("Published 20 November 2026");
    expect(html).toContain("First paragraph.");
    expect(html).toContain("Second paragraph.");
    expect(html).toContain("Third paragraph.");
    expect(html).toContain("← All issues");
  });

  it("uses the reference A-07 CMS labels, issue cards and article decision form", () => {
    const adminSource = readFileSync("src/features/magazine/AdminMagazinePage.tsx", "utf8");
    for (const text of [
      "Magazine CMS",
      "Publish issue PDFs and review student articles before they go live.",
      "New issue",
      "Create issue",
      "Articles awaiting review",
      "No submitted articles right now.",
      ">Article</th>",
      ">Submitted</th>",
      ">Decision</th>",
      "Assign to issue",
      "Edit before deciding",
      ">Published</span>",
      ">Draft</span>",
      ">Featured</span>",
    ]) {
      expect(adminSource).toContain(text);
    }

    const form = renderToStaticMarkup(
      createElement(AdminArticleModerationForm, { article, issues: [issue], onSubmit: vi.fn() }),
    );
    expect(form).toContain("Assign to issue");
    expect(form).toContain("Edit before deciding");
    expect(form).toContain(">Approve</button>");
    expect(form).toContain(">Reject</button>");
  });
});
