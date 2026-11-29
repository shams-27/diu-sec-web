import { expect, test } from "@playwright/test";

test("submits an application and shows a pending ID card", async ({ page }) => {
  await page.goto("/join");
  await page.getByLabel("Full name").fill("Test Student");
  const id = `${Math.floor(100 + Math.random() * 900)}-35-101`;
  await page.getByLabel("Student ID").fill(id);
  await page.getByLabel("Institutional email").fill(`${id}@diu.edu.bd`);
  await page.getByRole("button", { name: "Apply and get my ID card" }).click();
  await expect(page.getByText(/pending approval/i)).toBeVisible();
  await expect(page.getByRole("button", { name: /download pdf/i })).toBeVisible();
});
