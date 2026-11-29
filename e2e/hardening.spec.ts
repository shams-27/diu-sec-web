import { expect, test } from "@playwright/test";
import { PUBLIC_ROUTES } from "../src/app/seo";
import { authSecret, SESSION_COOKIE, signSessionCookie } from "./helpers";

test("all 14 public entry paths fit a 360px viewport", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const { path } of PUBLIC_ROUTES) {
    await page.goto(path);
    await expect(page.locator("main")).toBeVisible();
    await page.waitForLoadState("networkidle");
    const widths = await page.evaluate(() => ({
      document: document.documentElement.scrollWidth,
      viewport: window.innerWidth,
    }));
    expect(widths.document, `${path} overflows a 360px viewport`).toBeLessThanOrEqual(widths.viewport + 1);
  }
});

test("the first Tab reaches the skip link", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("main")).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: /skip to content/i })).toBeFocused();
});

test("the seeded super admin can reach both A-12 pages", async ({ page }) => {
  const value = signSessionCookie({ email: "president@diu.edu.bd" }, authSecret());
  await page.context().addCookies([{ name: SESSION_COOKIE, value, url: "http://localhost:5173" }]);

  await page.goto("/admin/access");
  await expect(page.getByRole("heading", { name: /access/i })).toBeVisible();
  await expect(page.getByText(/checking permissions/i)).toHaveCount(0);
  await expect(page.getByText(/not allowed/i)).toHaveCount(0);
  await expect(page.getByRole("table")).toBeVisible();

  await page.goto("/admin/audit");
  await expect(page.getByRole("heading", { name: /audit/i })).toBeVisible();
  await expect(page.getByText(/checking permissions/i)).toHaveCount(0);
  await expect(page.getByText(/not allowed/i)).toHaveCount(0);
  await expect(
    page.locator("form").filter({ has: page.getByRole("button", { name: "Apply filters" }) }),
  ).toBeVisible();
});
