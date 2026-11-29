import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("env example", () => {
  it("defaults to the Vite proxy instead of a cross-origin API URL", () => {
    const contents = readFileSync(".env.example", "utf8");
    expect(contents).toMatch(/^VITE_API_URL=\s*$/m);
    expect(contents).toMatch(/proxy/i);
    expect(contents).toMatch(/CORS/i);
  });
});
