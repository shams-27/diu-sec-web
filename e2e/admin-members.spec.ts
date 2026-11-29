import { expect, test } from "@playwright/test";
import { authSecret, SESSION_COOKIE, signSessionCookie } from "./helpers";

test("a seeded wing lead cannot approve another wing", async ({ page }) => {
  const wingsResponse = await page.request.get("/api/wings");
  expect(wingsResponse.ok()).toBeTruthy();
  const { wings } = (await wingsResponse.json()) as { wings: Array<{ id: string; name: string }> };
  const ownWing = wings.find((wing) => /web & mobile development/i.test(wing.name));
  expect(ownWing?.id).toBeTruthy();

  const token = signSessionCookie(
    {
      email: "lead.web@diu.edu.bd",
      name: "Web Wing Lead",
      role: "WING_LEAD",
      wingId: ownWing!.id,
    },
    authSecret(),
  );
  await page.context().addCookies([{ name: SESSION_COOKIE, value: token, url: "http://localhost:5173" }]);

  await page.goto("/admin/members");
  await expect(page.getByRole("heading", { name: /members/i })).toBeVisible();
  await expect(page.getByText(/web & mobile development/i).first()).toBeVisible();
  await expect(page.getByText(/competitive programming/i)).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^(approve|reject|revoke|reissue)$/i })).toHaveCount(0);
});
