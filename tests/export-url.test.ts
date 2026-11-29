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

  it("applies a review decision only on submit, not on select change", () => {
    const selectStart = source.indexOf('name="decision"');
    const select = source.slice(selectStart, source.indexOf("</select>", selectStart));
    expect(select).not.toContain("onChange");
    expect(select).not.toContain("review(");
    expect(source).toContain('const decision = new FormData(event.currentTarget).get("decision");');
    expect(source).toContain("if (decision) void review(member.id, decision as MemberReviewDecision);");
  });
});
