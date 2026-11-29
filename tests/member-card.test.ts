import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MemberIdCard } from "../src/features/membership/MemberIdCard";
import type { dto } from "../src/shared/contracts";

const read = (path: string) => readFileSync(path, "utf8");
const form = read("src/features/membership/MembershipForm.tsx");
const card = read("src/features/membership/MemberIdCard.tsx");
const join = read("src/features/membership/JoinPage.tsx");
const detail = read("src/features/membership/MemberCardPage.tsx");
const router = read("src/app/router.tsx");
const sources = `${form}\n${card}\n${join}\n${detail}`;

const member: dto.MemberCardDto = {
  id: "member-1",
  name: "Ada Lovelace",
  studentId: "221-35-123",
  email: "ada@diu.edu.bd",
  batch: "2022",
  status: "PENDING",
  memberCardNo: null,
  wingPrefId: "wing-1",
  wingName: "Competitive Programming",
};

describe("member card", () => {
  it("uses the shared ID and email validators, not local regexes", () => {
    expect(form).toMatch(/from "@diu-sec\/contracts"|from "\.\.\/\.\.\/shared\/contracts"/);
    expect(sources).not.toMatch(/\\d\{3\}-35-/);
    expect(sources).not.toMatch(/DIU-SEC-CERT/);
    expect(sources).not.toMatch(/github\.com/);
  });

  it("matches the reference application form copy and markup", () => {
    expect(join).toContain('className="text-sm font-semibold uppercase tracking-widest text-primary"');
    expect(join).toContain("Join the club");
    expect(join).toContain("Your digital member ID card is ready");
    expect(form).toContain('id="name"');
    expect(form).toContain("DIU SWE student ID");
    expect(form).toContain("Institutional email");
    expect(form).toContain("Format XXX-35-XXX");
    expect(form).toContain("No preference yet");
    expect(form).toContain("Apply and get my ID card");
    expect(form).toContain("mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm");
    expect(form).toContain('navigate(`/join/${');
  });

  it("keeps the honeypot, loading, empty and API error states", () => {
    expect(form).toContain("website");
    expect(form).toContain("tabIndex={-1}");
    expect(form).toContain('aria-hidden="true"');
    expect(form).toContain("apiPost");
    expect(form).toContain('role="alert"');
    expect(join).toContain("/api/wings");
    expect(join).toContain("Wing preferences are not available yet");
    expect(join).toContain("Could not load wings");
  });

  it("draws a 1000x600 card and shows PENDING APPROVAL while pending", () => {
    const html = renderToStaticMarkup(createElement(MemberIdCard, { member }));

    expect(card).toContain("WIDTH = 1000");
    expect(card).toContain("HEIGHT = 600");
    expect(card).toContain("toBlob");
    expect(card).toContain("fitText");
    expect(html).toContain("PENDING APPROVAL");
    expect(html).toContain("Member ID pending.");
    expect(html).toContain("Pending approval — your card becomes active once an admin approves it.");
    expect(html).toContain("Download PNG");
    expect(html).toContain("Download PDF");
  });

  it("renders ACTIVE and INVALID card states", () => {
    const active = renderToStaticMarkup(
      createElement(MemberIdCard, {
        member: { ...member, status: "APPROVED", memberCardNo: "SEC-2026-0001" },
      }),
    );
    expect(active).toContain("ACTIVE");
    expect(active).toContain("Member ID SEC-2026-0001.");
    expect(active).toContain("Active member card.");

    const invalid = renderToStaticMarkup(
      createElement(MemberIdCard, { member: { ...member, status: "REVOKED" } }),
    );
    expect(invalid).toContain("INVALID");
    expect(invalid).toContain("This card is no longer valid.");
  });

  it("serves the card detail at /join/:memberId from the public DTO endpoint", () => {
    expect(router).toContain('path="/join/:memberId"');
    expect(detail).toContain("/api/members/public/");
    expect(detail).toContain("Your club card");
    expect(detail).toContain("The status always reflects the latest review decision.");
    expect(detail).toContain("Back to application");
    expect(detail).toContain("MemberCardDto");
  });
});
