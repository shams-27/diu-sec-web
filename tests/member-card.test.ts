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
const packageJson = read("package.json");
const sources = `${form}\n${card}\n${join}\n${detail}`;

const BUTTON_OUTLINE_CLASS =
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 border-border bg-background hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:border-input dark:bg-input/30 dark:hover:bg-input/50 h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2";
const SUBMIT_CLASS =
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 bg-primary text-primary-foreground hover:bg-primary/80 h-9 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 w-full sm:w-auto";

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

  it("uses the exact composed reference button classes", () => {
    expect(card.split(`className="${BUTTON_OUTLINE_CLASS}"`).length - 1).toBe(2);
    expect(card.split("disabled={busy}").length - 1).toBe(2);
    expect(form).toContain(`className="${SUBMIT_CLASS}"`);
  });

  it("exports the card PDF in the browser with pdf-lib", () => {
    expect(card).toContain('from "pdf-lib"');
    expect(card).toContain("PDFDocument.create()");
    expect(card).toContain("embedPng");
    expect(card).toContain("addPage([WIDTH, HEIGHT])");
    expect(card).toContain("page.drawImage");
    expect(card).not.toContain("/card.pdf");
    expect(packageJson).toContain('"pdf-lib"');
    expect(sources).not.toContain("cardToken");
    expect(sources).not.toContain("diu-sec-card-");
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
    expect(detail).toContain("<Link");
    expect(detail).toContain('to="/join"');
    expect(detail).not.toContain('href="/join"');
    expect(detail).toContain("MemberCardDto");
  });
});
