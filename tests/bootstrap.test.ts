import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(`${dir}/${entry.name}`) : [`${dir}/${entry.name}`],
  );

describe("web bootstrap", () => {
  it("has the required files", () => {
    for (const path of [
      "index.html",
      "vite.config.ts",
      "package.json",
      "src/main.tsx",
      "src/App.tsx",
      "src/shared/api/client.ts",
      "src/features/home/HomePage.tsx",
    ]) {
      expect(existsSync(path), path).toBe(true);
    }
  });

  it("keeps Prisma out of the frontend", () => {
    for (const file of walk("src").filter((file) => /\.(ts|tsx)$/.test(file))) {
      expect(readFileSync(file, "utf8"), file).not.toContain("@prisma/client");
    }
  });
});
