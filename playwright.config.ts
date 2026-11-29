import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  use: {
    baseURL: "http://localhost:5173",
  },
  webServer: [
    {
      command: "pnpm dev",
      cwd: "../diu-sec-api",
      url: "http://localhost:4000/api/health",
      reuseExistingServer: !process.env.CI,
    },
    {
      command: "pnpm dev --port 5173",
      cwd: ".",
      url: "http://localhost:5173",
      reuseExistingServer: !process.env.CI,
    },
  ],
});
