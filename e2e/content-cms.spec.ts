import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { authSecret, SESSION_COOKIE, signSessionCookie } from "./helpers";

const ADMIN_EMAIL = "president@diu.edu.bd";
const utcMinute = (offsetMs: number) => new Date(Date.now() + offsetMs).toISOString().slice(0, 16);

async function signIn(page: Page): Promise<void> {
  const value = signSessionCookie({ email: ADMIN_EMAIL }, authSecret());
  await page.context().addCookies([{ name: SESSION_COOKIE, value, url: "http://localhost:5173" }]);
}

test("an admin approves a project and schedules a notice for the public pages", async ({ page }) => {
  await signIn(page);
  const suffix = randomUUID();
  const projectTitle = `E2E Project ${suffix}`;
  const noticeTitle = `E2E Notice ${suffix}`;
  const expiredTitle = `E2E Expired Notice ${suffix}`;
  const expiredPublishAt = utcMinute(-180_000);
  const expiredExpireAt = utcMinute(-120_000);
  let projectId: string | null = null;
  let expiredId: string | null = null;
  let noticeId: string | null = null;

  try {
    const createdProject = await page.request.post("/api/admin/projects", {
      data: {
        title: projectTitle,
        description: "Throwaway project created by the content CMS e2e.",
        githubUrl: "https://github.com/diu-sec/e2e-content",
        techStack: ["React"],
        contributors: ["E2E Tester"],
        tags: ["e2e"],
        status: "SUBMITTED",
        featured: false,
      },
    });
    expect(createdProject.ok(), await createdProject.text()).toBeTruthy();
    projectId = ((await createdProject.json()) as { id: string }).id;

    const expired = await page.request.post("/api/admin/notices", {
      data: {
        title: expiredTitle,
        body: "Throwaway expired notice created by the content CMS e2e.",
        category: "CONTEST",
        pinned: false,
        publishAt: expiredPublishAt,
        expireAt: expiredExpireAt,
      },
    });
    expect(expired.ok(), await expired.text()).toBeTruthy();
    expiredId = ((await expired.json()) as { id: string }).id;

    await page.goto("/admin/notices");
    await expect(page.getByRole("heading", { name: "Notice board" })).toBeVisible();
    const publishNotice = page.getByRole("form", { name: "Publish notice" });
    await publishNotice.getByLabel("Title").fill(noticeTitle);
    await publishNotice.getByLabel("Body").fill("Throwaway notice scheduled by the content CMS e2e.");
    await publishNotice.getByLabel("Category").selectOption("CAMPUS");
    await publishNotice.getByLabel("Publish at (UTC)").fill(utcMinute(-60_000));
    const noticeResponse = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/admin/notices") &&
        response.request().method() === "POST" &&
        response.status() === 201,
    );
    await publishNotice.getByRole("button", { name: "Publish notice" }).click();
    const createdNotice = await noticeResponse;
    expect(createdNotice.ok()).toBeTruthy();
    noticeId = ((await createdNotice.json()) as { id: string }).id;
    expect(noticeId).toBeTruthy();
    await expect(page.getByText(noticeTitle)).toBeVisible();

    await page.goto("/admin/projects");
    const review = page.getByRole("form", { name: `Review ${projectTitle}` });
    await review.getByRole("button", { name: "Approve" }).click();
    await expect(page.getByRole("row").filter({ hasText: projectTitle })).toContainText("APPROVED");

    await page.goto("/projects");
    await expect(page.getByRole("heading", { name: projectTitle })).toBeVisible();

    await page.goto("/notices");
    await expect(page.getByRole("heading", { name: noticeTitle })).toBeVisible();
    await expect(page.getByRole("heading", { name: expiredTitle })).toHaveCount(0);
    await page.getByRole("link", { name: "CAMPUS", exact: true }).click();
    await expect(page.getByRole("heading", { name: noticeTitle })).toBeVisible();
    await page.getByRole("link", { name: "URGENT", exact: true }).click();
    await expect(page.getByRole("heading", { name: noticeTitle })).toHaveCount(0);
  } finally {
    if (projectId) {
      const cleanup = await page.request.post(`/api/admin/projects/${projectId}/review`, {
        data: { decision: "REJECT", featured: false },
      });
      expect(cleanup.ok(), await cleanup.text()).toBeTruthy();
    }
    if (expiredId) {
      const cleanup = await page.request.post("/api/admin/notices", {
        data: {
          id: expiredId,
          title: expiredTitle,
          body: "Throwaway expired notice created by the content CMS e2e.",
          category: "CONTEST",
          pinned: false,
          publishAt: expiredPublishAt,
          expireAt: expiredExpireAt,
        },
      });
      expect(cleanup.ok(), await cleanup.text()).toBeTruthy();
    }
    if (noticeId) {
      const cleanup = await page.request.post("/api/admin/notices", {
        data: {
          id: noticeId,
          title: noticeTitle,
          body: "Throwaway notice scheduled by the content CMS e2e.",
          category: "CAMPUS",
          pinned: false,
          publishAt: expiredPublishAt,
          expireAt: expiredExpireAt,
        },
      });
      expect(cleanup.ok(), await cleanup.text()).toBeTruthy();
    }
  }
});
