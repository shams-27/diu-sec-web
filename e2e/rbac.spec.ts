import { expect, test } from "@playwright/test";
import { authSecret, SESSION_COOKIE, signSessionCookie } from "./helpers";

test("unauthenticated visitor cannot see the admin dashboard", async ({ page }) => {
  await page.goto("/admin");
  await expect(page.getByText(/sign in with your DIU account/i)).toBeVisible();
  await expect(page.getByText("Active members", { exact: true })).toHaveCount(0);
});

test("signed-in admin can sign out from the admin header", async ({ page }) => {
  const value = signSessionCookie(
    { email: "president@diu.edu.bd", name: "DIU SEC President", role: "SUPER_ADMIN" },
    authSecret(),
  );
  await page.context().addCookies([{ name: SESSION_COOKIE, value, url: "http://localhost:5173" }]);
  await page.goto("/admin");
  await expect(page.getByText("Active members", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByText(/sign in with your DIU account/i)).toBeVisible();
  await page.goto("/admin");
  await expect(page.getByText(/sign in with your DIU account/i)).toBeVisible();
});

test("a failed logout POST shows an error instead of pretending to sign out", async ({ page }) => {
  const value = signSessionCookie({ email: "president@diu.edu.bd", role: "SUPER_ADMIN" }, authSecret());
  await page.context().addCookies([{ name: SESSION_COOKIE, value, url: "http://localhost:5173" }]);
  await page.route("**/api/auth/logout", (route) => route.abort());
  await page.goto("/admin");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("alert")).toContainText(/could not sign out/i);
  await expect(page.getByText("Active members", { exact: true })).toBeVisible();
});

test("the public header has no sign-out control", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Sign out" })).toHaveCount(0);
});
