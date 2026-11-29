import { expect, test } from "@playwright/test";
import { SESSION_COOKIE } from "./helpers";
import { REFERENCE_SESSION_COOKIE, referenceAdminCookie, spaAdminCookie } from "./visual-cookies";
import { resolveVisualPath, visualRoutes } from "./visual-routes";

const baseURL = process.env.VISUAL_BASE_URL ?? "http://localhost:5173";
const capturingReference = Boolean(process.env.VISUAL_BASE_URL);

const viewports = [
  { name: "mobile", width: 360, height: 740 },
  { name: "desktop", width: 1440, height: 900 },
];

test.use({ colorScheme: "light", reducedMotion: "reduce" });

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-11-29T00:00:00Z"));
});

for (const route of visualRoutes) {
  for (const viewport of viewports) {
    test(`${route.name} ${viewport.name}`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      if (route.admin) {
        const [name, value] = capturingReference
          ? [REFERENCE_SESSION_COOKIE, referenceAdminCookie()]
          : [SESSION_COOKIE, spaAdminCookie()];
        await page.context().addCookies([{ name, value, url: baseURL }]);
      }

      await page.goto(await resolveVisualPath(route.path));
      await expect(page.locator("main")).toBeVisible();
      await page.evaluate(async () => {
        await document.fonts.ready;
      });
      await route.prepare?.(page);

      await expect(page).toHaveScreenshot(`${route.name}-${viewport.name}.png`, {
        fullPage: true,
        animations: "disabled",
        caret: "hide",
        scale: "css",
        threshold: 0,
        maxDiffPixelRatio: 0,
      });
    });
  }
}
