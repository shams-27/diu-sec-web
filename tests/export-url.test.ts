import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync("src/features/members/AdminMembersPage.tsx", "utf8");

describe("admin member CSV export", () => {
  it("links to the audited export endpoint with active filters", () => {
    expect(source).toContain('href={`/api/admin/members/export?${query.toString()}`}');
    expect(source).toContain("Export CSV");
    expect(source).toContain("Apply filters");
    expect(source).toContain("Review applications and manage digital member ID cards.");
    expect(source).toContain("No applications match these filters yet.");
  });
});
