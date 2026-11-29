import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { authSecret, SESSION_COOKIE, signSessionCookie } from "./helpers";

const ADMIN_EMAIL = "president@diu.edu.bd";
const LEAD_EMAIL = "lead.web@diu.edu.bd";
const OTHER_WING = "competitive-programming";

async function signIn(page: Page, email: string): Promise<void> {
  const value = signSessionCookie({ email }, authSecret());
  await page.context().addCookies([{ name: SESSION_COOKIE, value, url: "http://localhost:5173" }]);
}

async function adminWings(page: Page) {
  const response = await page.request.get("/api/admin/wings");
  expect(response.ok()).toBeTruthy();
  const body = (await response.json()) as { wings: Array<{ id: string; slug: string }> };
  return body.wings;
}

async function createEvent(page: Page, wingId: string): Promise<{ id: string; slug: string }> {
  const slug = `e2e-${randomUUID()}`;
  const created = await page.request.post("/api/admin/events", {
    data: {
      type: "WORKSHOP",
      title: slug,
      description: "Throwaway event created by e2e.",
      startsAt: new Date(Date.now() + 86_400_000).toISOString().slice(0, 16),
      capacity: 5,
      status: "PUBLISHED",
      wingId,
    },
  });
  expect(created.ok(), await created.text()).toBeTruthy();
  const eventResponse = await page.request.get(`/api/events/${slug}`);
  expect(eventResponse.ok()).toBeTruthy();
  return (await eventResponse.json()) as { id: string; slug: string };
}

async function issue(page: Page, recipients: string, eventId?: string) {
  const response = await page.request.post("/api/admin/certificates/issue", {
    data: { ...(eventId ? { eventId } : {}), type: "PARTICIPANT", recipients },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
  const body = (await response.json()) as { certificates: Array<{ certId: string }> };
  expect(body.certificates.length).toBe(1);
  return body.certificates[0];
}

test("a throwaway certificate verifies publicly and revocation is immediate", async ({ page }) => {
  await signIn(page, ADMIN_EMAIL);
  const recipient = "E2E Recipient";
  const certificate = await issue(page, `${recipient}, e2e-${randomUUID()}@diu.edu.bd`);

  const valid = await page.request.get(`/api/verify?certId=${certificate.certId}`);
  expect(valid.ok()).toBeTruthy();
  const validBody = (await valid.json()) as { status: string; certificate?: { recipientName: string } };
  expect(validBody.status).toBe("VALID");
  expect(validBody.certificate?.recipientName).toBe(recipient);

  await page.goto(`/verify/${certificate.certId}`);
  await expect(page.getByText("VALID", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: recipient })).toBeVisible();
  const pdf = await page.request.get(`/api/certificates/${certificate.certId}/pdf`);
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toMatch(/application\/pdf/);

  await page.goto("/admin/certificates");
  const row = page.getByRole("row").filter({ hasText: certificate.certId });
  await expect(row.getByRole("rowheader")).toContainText(recipient);
  await row.getByLabel(`Reason for revoking ${recipient}`).fill("e2e revocation");
  await row.getByRole("button", { name: `Revoke certificate for ${recipient}` }).click();
  await expect(row.getByText("REVOKED")).toBeVisible();

  const revoked = await page.request.get(`/api/verify?certId=${certificate.certId}`);
  expect(((await revoked.json()) as { status: string }).status).toBe("REVOKED");
  await page.goto(`/verify/${certificate.certId}`);
  await expect(page.getByText("REVOKED", { exact: true })).toBeVisible();
  await expect(page.getByText(/revoked and is no longer valid/i)).toBeVisible();
});

test("a wing lead cannot issue or revoke another wing's certificates", async ({ page }) => {
  await signIn(page, ADMIN_EMAIL);
  const wings = await adminWings(page);
  const other = wings.find((wing) => wing.slug === OTHER_WING);
  expect(other?.id).toBeTruthy();
  const event = await createEvent(page, other!.id);
  const recipient = "Foreign Recipient";
  const foreign = await issue(page, `${recipient}, e2e-${randomUUID()}@diu.edu.bd`, event.id);
  const eventLess = await issue(page, `Admin Only Recipient, e2e-${randomUUID()}@diu.edu.bd`);

  await signIn(page, LEAD_EMAIL);
  const eventLessIssue = await page.request.post("/api/admin/certificates/issue", {
    data: { type: "EXECUTIVE", recipients: `Blocked Recipient, e2e-${randomUUID()}@diu.edu.bd` },
  });
  expect(eventLessIssue.status(), await eventLessIssue.text()).toBe(403);
  const foreignIssue = await page.request.post("/api/admin/certificates/issue", {
    data: { eventId: event.id, type: "PARTICIPANT", recipients: `Blocked Recipient, e2e-${randomUUID()}@diu.edu.bd` },
  });
  expect(foreignIssue.status(), await foreignIssue.text()).toBe(403);
  const revoke = await page.request.post(`/api/admin/certificates/${foreign.certId}/revoke`, { data: { reason: "e2e" } });
  expect(revoke.status(), await revoke.text()).toBe(403);

  const listed = await page.request.get("/api/admin/certificates");
  expect(listed.ok()).toBeTruthy();
  const certificates = (await listed.json()) as Array<{ certId: string }>;
  expect(certificates.some((item) => item.certId === foreign.certId)).toBe(false);
  expect(certificates.some((item) => item.certId === eventLess.certId)).toBe(false);

  await page.goto("/admin/certificates");
  await expect(page.getByRole("heading", { name: "Certificates" })).toBeVisible();
  await expect(page.getByText(foreign.certId)).toHaveCount(0);
  await expect(page.getByRole("button", { name: `Revoke certificate for ${recipient}` })).toHaveCount(0);
  await expect(page.locator('select[name="eventId"] option').filter({ hasText: event.slug })).toHaveCount(0);

  // Public verification is deliberately available to everyone, including other wings.
  await page.goto(`/verify/${foreign.certId}`);
  await expect(page.getByText("VALID", { exact: true })).toBeVisible();
});
