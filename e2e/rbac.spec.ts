import { expect, test } from "@playwright/test";

test("unauthenticated visitor cannot see the admin dashboard", async ({ page }) => {
  await page.goto("/admin");
  await expect(page.getByText(/sign in with your DIU account/i)).toBeVisible();
  await expect(page.getByText(/active members/i)).toHaveCount(0);
});
