import { randomUUID } from "node:crypto";
import { expect, test, type APIResponse, type Page } from "@playwright/test";
import { authSecret, SESSION_COOKIE, signSessionCookie } from "./helpers";

const ADMIN_EMAIL = "president@diu.edu.bd";
const LEAD_EMAIL = "lead.web@diu.edu.bd";
const OWN_WING = "web-mobile-dev";
const OTHER_WING = "competitive-programming";

async function signIn(page: Page, email: string): Promise<void> {
  const value = signSessionCookie({ email }, authSecret());
  await page.context().addCookies([{ name: SESSION_COOKIE, value, url: "http://localhost:5173" }]);
}

async function wings(page: Page) {
  await signIn(page, ADMIN_EMAIL);
  const response = await page.request.get("/api/admin/wings");
  expect(response.ok()).toBeTruthy();
  const body = (await response.json()) as { wings: Array<{ id: string; slug: string }> };
  return body.wings;
}

/** Throwaway published event; the title is already a valid unique slug. */
async function createEvent(page: Page, wingId: string): Promise<{ id: string; slug: string }> {
  const slug = `e2e-${randomUUID()}`;
  const startsAt = new Date(Date.now() + 86_400_000).toISOString().slice(0, 16);
  const endsAt = new Date(Date.now() + 90_000_000).toISOString().slice(0, 16);
  const created = await page.request.post("/api/admin/events", {
    data: { type: "WORKSHOP", title: slug, description: "Throwaway event created by e2e.", startsAt, endsAt, capacity: 5, status: "PUBLISHED", wingId },
  });
  expect(created.ok(), await created.text()).toBeTruthy();
  const eventResponse = await page.request.get(`/api/events/${slug}`);
  expect(eventResponse.ok()).toBeTruthy();
  const event = (await eventResponse.json()) as { id: string; slug: string };
  return event;
}

test("a public registration shows a QR code and an admin can check it in", async ({ page }) => {
  // Unique forwarded IP keeps repeated runs out of the shared Postgres rate-limit bucket.
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": `e2e-${randomUUID()}` });
  const wingList = await wings(page);
  const wing = wingList.find((item) => item.slug === OWN_WING);
  expect(wing?.id).toBeTruthy();
  const event = await createEvent(page, wing!.id);

  await page.goto(`/events/${event.slug}`);
  await expect(page.getByRole("heading", { name: event.slug })).toBeVisible();
  const email = `e2e-${randomUUID()}@diu.edu.bd`;
  await page.getByLabel("Name").fill("E2E Attendee");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: /reserve seat/i }).click();
  await expect(page.getByText("Seat reserved", { exact: true })).toBeVisible();
  await expect(page.getByRole("img", { name: /QR code for event check-in/i })).toBeVisible();
  const tokenText = await page.getByText(/^DIU-SEC-EVT-/).textContent();
  const token = tokenText?.match(/DIU-SEC-EVT-[0-9a-f]+/)?.[0];
  expect(token).toBeTruthy();

  await signIn(page, ADMIN_EMAIL);
  await page.goto(`/admin/events/${event.id}/checkin`);
  await expect(page.getByRole("heading", { name: `Check-in: ${event.slug}` })).toBeVisible();
  await page.getByLabel("QR token").fill(token!);
  await page.getByRole("button", { name: /^check in$/i }).click();
  await expect(page.getByText(/checked in: e2e attendee/i)).toBeVisible();

  const registrations = await page.request.get(`/api/admin/events/${event.id}/registrations`);
  expect(registrations.ok()).toBeTruthy();
  const body = (await registrations.json()) as { registrations: Array<{ email: string; checkedInAt: string | null }> };
  expect(body.registrations.find((item) => item.email === email)?.checkedInAt).toBeTruthy();
});

test("a wing lead is denied another wing's event admin pages and writes", async ({ page }) => {
  const wingList = await wings(page);
  const own = wingList.find((item) => item.slug === OWN_WING);
  const other = wingList.find((item) => item.slug === OTHER_WING);
  expect(own?.id).toBeTruthy();
  expect(other?.id).toBeTruthy();
  expect(other!.id).not.toBe(own!.id);
  const foreignEvent = await createEvent(page, other!.id);

  await signIn(page, LEAD_EMAIL);
  const payload = {
    type: "WORKSHOP",
    title: `e2e-${randomUUID()}`,
    description: "Throwaway event created by e2e.",
    startsAt: new Date(Date.now() + 86_400_000).toISOString().slice(0, 16),
    capacity: 5,
    status: "PUBLISHED",
    wingId: other!.id,
  };
  const create = await page.request.post("/api/admin/events", { data: payload });
  expect(create.status(), await create.text()).toBe(403);
  const read = await page.request.get(`/api/admin/events/${foreignEvent.id}`);
  expect(read.status()).toBe(403);
  const checkIn: APIResponse = await page.request.post(`/api/admin/events/${foreignEvent.id}/checkin`, {
    data: { eventId: foreignEvent.id, qrToken: "DIU-SEC-EVT-e2e" },
  });
  expect(checkIn.status(), await checkIn.text()).toBe(403);

  await page.goto(`/admin/events/${foreignEvent.id}/checkin`);
  await expect(page.getByText(/could not load the check-in desk/i)).toBeVisible();
  await expect(page.getByRole("heading", { name: /manual check-in/i })).toHaveCount(0);

  await page.goto("/admin/events");
  await expect(page.getByRole("heading", { name: /events, courses & attendance/i })).toBeVisible();
  await expect(page.getByText(foreignEvent.slug)).toHaveCount(0);
});
