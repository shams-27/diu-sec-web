import { expect, test } from "@playwright/test";

test("renders the API health response", async ({ page }) => {
  await page.goto("/health");
  await expect(page.getByText(/api status: ok/i)).toBeVisible();
});
