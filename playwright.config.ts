import { defineConfig } from "@playwright/test";

const apiServer = {
  command: "pnpm dev",
  cwd: "../diu-sec-api",
  url: "http://localhost:4000/api/health",
  reuseExistingServer: !process.env.CI,
};
const webServer = {
  command: "pnpm dev --port 5173",
  cwd: ".",
  url: "http://localhost:5173",
  reuseExistingServer: !process.env.CI,
};

export default defineConfig({
  testDir: "./e2e",
  workers: 2,
  use: {
    baseURL: process.env.VISUAL_BASE_URL ?? "http://localhost:5173",
  },
  webServer: process.env.VISUAL_BASE_URL ? [apiServer] : [apiServer, webServer],
  projects: [
    { name: "chromium", testIgnore: "**/visual.spec.ts" },
    { name: "visual", testMatch: "**/visual.spec.ts" },
  ],
});
