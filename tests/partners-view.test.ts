import { SPONSOR_KINDS } from "@diu-sec/contracts";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  PartnersErrorView,
  PartnersLoadingView,
  SponsorList,
  partnersMessageFor,
} from "../src/features/partners/PartnersPage";
import {
  AdminSponsorForm,
  canWriteSponsors,
  readLogoDataUrl,
} from "../src/features/partners/AdminSponsorsPage";
import { apiGet } from "../src/shared/api/client";
import type { dto, SessionUser } from "../src/shared/contracts";

const partner: dto.SponsorDto = {
  id: "sponsor-1",
  kind: "PARTNER",
  name: "Acme Corp",
  logoUrl: "https://example.org/acme.png",
  websiteUrl: "https://example.org/acme",
  tier: "Gold",
  bio: "Industry partner since 2020.",
  order: 1,
  createdAt: "2026-11-20T10:00:00.000Z",
};

const sponsor: dto.SponsorDto = {
  ...partner,
  id: "sponsor-2",
  kind: "SPONSOR",
  name: "Beta Labs",
  logoUrl: null,
  websiteUrl: "https://example.org/beta",
  tier: null,
  bio: null,
  order: 2,
};

const advisor: dto.SponsorDto = {
  ...partner,
  id: "sponsor-3",
  kind: "FACULTY_ADVISOR",
  name: "Dr. Rahim",
  logoUrl: null,
  websiteUrl: "https://example.org/rahim",
  tier: null,
  bio: null,
  order: 3,
};

const admin: SessionUser = {
  sub: "admin@diu.edu.bd",
  email: "admin@diu.edu.bd",
  name: "Club President",
  id: "user-1",
  role: "SUPER_ADMIN",
  wingId: null,
};

describe("partners views", () => {
  it("renders loading, empty and retryable error states", async () => {
    const loading = renderToStaticMarkup(createElement(PartnersLoadingView));
    const empty = renderToStaticMarkup(createElement(SponsorList, { sponsors: [] }));
    expect(loading).toContain('aria-busy="true"');
    expect(loading).toContain("Loading partners…");
    expect(empty).toContain("No partners or sponsors have been announced yet. Check back soon.");

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("nope", { status: 500 })));
    let message = "";
    try {
      await apiGet("/api/partners");
    } catch (error) {
      message = partnersMessageFor(error, "Could not load partners");
    } finally {
      vi.unstubAllGlobals();
    }
    const errorHtml = renderToStaticMarkup(createElement(PartnersErrorView, { message, onRetry: vi.fn() }));
    expect(message).toContain("API request failed: 500");
    expect(errorHtml).toContain("API request failed: 500");
    expect(errorHtml).toContain("Retry");
  });

  it("groups sponsors by kind with logos, initial fallbacks and safe external links", () => {
    const html = renderToStaticMarkup(createElement(SponsorList, { sponsors: [advisor, sponsor, partner] }));

    const labels = ["Industry partners", "Sponsors", "Faculty advisors"];
    const positions = labels.map((label) => html.indexOf(`>${label}</h2>`));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect(positions[0]).toBeLessThan(positions[1]);
    expect(positions[1]).toBeLessThan(positions[2]);

    expect(html).toContain(`src="${partner.logoUrl}"`);
    expect(html).toContain('alt=""');
    expect(html).toContain(partner.bio ?? "");
    expect(html).toContain(partner.tier ?? "");
    expect(html).toContain(`href="${partner.websiteUrl}" target="_blank" rel="noreferrer"`);
    expect(html).toContain(`<span class="break-all">${partner.websiteUrl}</span>`);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain(">D</span>");
    expect(html).toContain('class="card-lift rounded-2xl border border-border bg-card p-5 shadow-sm"');
  });

  it("exposes the sponsor editor fields with a hidden id and gates them by role", () => {
    const form = renderToStaticMarkup(createElement(AdminSponsorForm, { sponsor: partner }));
    for (const name of ["id", "kind", "name", "logo", "websiteUrl", "tier", "bio", "order"]) {
      expect(form).toContain(`name="${name}"`);
    }
    expect(form).toContain('type="hidden" name="id"');
    expect(form).toContain(`value="${partner.id}"`);
    expect(form).toContain(`value="${partner.name}"`);
    expect(form).toContain(`value="${partner.websiteUrl}"`);
    expect(form).toContain(`value="${partner.tier}"`);
    expect(form).toContain(partner.bio ?? "");
    for (const kind of SPONSOR_KINDS) {
      expect(form).toContain(`value="${kind}"`);
    }
    expect(form).toContain('type="file"');

    const readOnly = renderToStaticMarkup(createElement(AdminSponsorForm, { sponsor: partner, canWrite: false }));
    expect(readOnly).toContain("Read only");
    expect(readOnly).not.toContain('name="name"');

    expect(canWriteSponsors(null)).toBe(false);
    expect(canWriteSponsors(admin)).toBe(true);
    expect(canWriteSponsors({ ...admin, role: "GENERAL_SECRETARY" })).toBe(true);
    expect(canWriteSponsors({ ...admin, role: "WING_LEAD" })).toBe(false);
    expect(canWriteSponsors({ ...admin, role: "PUBLICATION_EDITOR" })).toBe(false);
    expect(canWriteSponsors({ ...admin, role: null })).toBe(false);
  });

  it("reads a chosen logo as a data URL before posting it", async () => {
    class FakeFileReader {
      result: string | null = null;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      readAsDataURL(): void {
        this.result = "data:image/png;base64,abc";
        this.onload?.();
      }
    }
    vi.stubGlobal("FileReader", FakeFileReader);
    try {
      expect(await readLogoDataUrl({} as File)).toBe("data:image/png;base64,abc");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("uses the reference partners hero and grouped section labels", () => {
    const source = readFileSync("src/features/partners/PartnersPage.tsx", "utf8");
    expect(source).toContain('eyebrow="Our community"');
    expect(source).toContain('title="Partners & sponsors"');
    expect(source).toContain("Industry partners");
    expect(source).toContain("Faculty advisors");
    expect(source).toContain("No partners or sponsors have been announced yet. Check back soon.");
    expect(source).toContain("lg:grid-cols-3");
  });

  it("uses the reference A-11 sponsor form, table and current-logo note", () => {
    const source = readFileSync("src/features/partners/AdminSponsorsPage.tsx", "utf8");
    for (const text of [
      "Partners &amp; sponsors",
      "Manage industry partners, sponsors and faculty advisors from the Dept. of SWE.",
      "Add an entry",
      "Partners, sponsors &amp; advisors",
      ">Name</th>",
      ">Kind</th>",
      ">Tier</th>",
      ">Website</th>",
      ">Order</th>",
      ">Edit</th>",
      "Open link",
      "No entries yet. Add the first one above.",
      "The current logo is kept unless you choose a new file.",
      "Edit entry",
      "Save entry",
    ]) {
      expect(source).toContain(text);
    }

    const form = renderToStaticMarkup(createElement(AdminSponsorForm, { sponsor: partner }));
    expect(form).toContain("Logo (optional)");
    expect(form).toContain("Website URL (optional)");
    expect(form).toContain("Bio (optional)");
    expect(form).toContain("The current logo is kept unless you choose a new file.");
  });
});
