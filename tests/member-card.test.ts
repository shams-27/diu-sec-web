import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");
const form = read("src/features/membership/MembershipForm.tsx");
const card = read("src/features/membership/MemberIdCard.tsx");
const page = read("src/features/membership/JoinPage.tsx");
const sources = `${form}\n${card}\n${page}`;

describe("member card", () => {
  it("uses the shared ID and email validators, not local regexes", () => {
    expect(form).toMatch(/from "\.\.\/\.\.\/shared\/contracts"/);
    expect(sources).not.toMatch(/\\d\{3\}-35-/);
    expect(sources).not.toMatch(/diu\.edu\.bd/);
    expect(sources).not.toMatch(/DIU-SEC-CERT/);
    expect(sources).not.toMatch(/github\.com/);
  });

  it("draws an accessible 1000x600 card with both downloads", () => {
    expect(card).toMatch(/width=\{1000\} height=\{600\}/);
    expect(card).toMatch(/toBlob/);
    expect(card).toMatch(/diu-sec-id-\$\{member\.studentId\}\.png/);
    expect(card).toMatch(/\/api\/members\/\$\{member\.memberId\}\/card\.pdf\?token=/);
    expect(card).toMatch(/PENDING APPROVAL/);
    expect(card).toMatch(/sr-only/);
    expect(card).toMatch(/Download PDF/);
  });

  it("posts the honeypot and shows loading, empty and error states", () => {
    expect(form).toMatch(/website/);
    expect(form).toMatch(/tabIndex=\{-1\}/);
    expect(form).toMatch(/aria-hidden="true"/);
    expect(form).toMatch(/apiPost/);
    expect(form).toMatch(/role="alert" aria-live="assertive"/);
    expect(page).toMatch(/\/api\/wings/);
    expect(page).toMatch(/Loading/);
    expect(page).toMatch(/No wings/);
    expect(page).toMatch(/role="alert"/);
  });
});
