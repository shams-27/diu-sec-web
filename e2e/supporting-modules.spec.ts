import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { authSecret, SESSION_COOKIE, signSessionCookie } from "./helpers";

const ADMIN_EMAIL = "president@diu.edu.bd";
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

async function signIn(page: Page): Promise<void> {
  const value = signSessionCookie({ email: ADMIN_EMAIL }, authSecret());
  await page.context().addCookies([{ name: SESSION_COOKIE, value, url: "http://localhost:5173" }]);
}

async function expectPageReady(page: Page, heading: string): Promise<void> {
  await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
  await expect(page.getByText(/could not load|could not send/i)).toHaveCount(0);
}

test("supporting pages load, the gallery lightbox works and a contact message is stored", async ({ page }) => {
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": `e2e-support-${randomUUID()}` });
  await signIn(page);

  const title = `E2E Album ${randomUUID()}`;
  const created = await page.request.post("/api/admin/gallery", {
    data: { title, category: "OTHER", cover: PNG },
  });
  expect(created.ok(), await created.text()).toBeTruthy();
  const album = (await created.json()) as { id: string };
  expect(album.id).toBeTruthy();

  const photo = await page.request.post("/api/admin/gallery/photos", {
    data: { albumId: album.id, photo: PNG, caption: "E2E photo", order: 0 },
  });
  expect(photo.ok(), await photo.text()).toBeTruthy();

  await page.goto("/resources");
  await expectPageReady(page, "Resources");
  await page.goto("/partners");
  await expectPageReady(page, "Partners & sponsors");

  await page.goto("/gallery");
  await expectPageReady(page, "Gallery");
  const card = page.locator("li").filter({ has: page.getByRole("heading", { name: title }) });
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: /view 1 photo/i }).click();
  const dialog = page.getByRole("dialog", { name: title });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("1 / 1")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(dialog.getByText("1 / 1")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);

  await page.goto("/faq");
  await expectPageReady(page, "Frequently asked questions");

  await page.goto("/contact");
  await expectPageReady(page, "Contact us");
  await page.getByLabel("Name").fill("E2E Supporter");
  await page.getByLabel("Email").fill(`e2e-support-${randomUUID()}@diu.edu.bd`);
  await page.getByRole("textbox", { name: "Message", exact: true }).fill("Supporting modules smoke test message.");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText(/thanks — your message is with the club team/i)).toBeVisible();
});
