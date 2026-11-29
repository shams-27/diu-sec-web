import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { HeroEventBanner, HERO_BANNER_CLASS } from "../src/features/home/HeroEventBanner";
import { HomeHighlights } from "../src/features/home/HomeHighlights";
import { HomePage } from "../src/features/home/HomePage";
import type { dto } from "../src/shared/contracts";

const NOW = "2026-11-29T00:00:00.000Z";

const event: dto.HomeEventDto = {
  id: "event-1",
  slug: "hackathon-2026",
  title: "DIU Hackathon 2026",
  type: "HACKATHON",
  startsAt: "2026-12-10T09:00:00.000Z",
  capacity: 20,
  seatsTaken: 8,
};

const wing: dto.HomeWingDto = {
  id: "wing-1",
  slug: "competitive-programming",
  name: "Competitive Programming",
  description: "Train as a team for ICPC, NCPC and national contests.",
};

const highlights: dto.HomeHighlightsDto = {
  upcoming: [event],
  wings: [wing],
  nextEvent: event,
  nowIso: NOW,
};

function render(node: ReactNode): string {
  return renderToStaticMarkup(createElement(MemoryRouter, null, node));
}

function source(path: string): string {
  return readFileSync(new URL(`../src/features/home/${path}`, import.meta.url), "utf8");
}

describe("home page parity", () => {
  it("renders the reference hero, CTAs and impact values with height-matched loading fallbacks", () => {
    const html = render(createElement(HomePage));

    expect(html).toContain('class="space-y-16"');
    expect(html).toContain(
      'class="hero-surface relative overflow-hidden rounded-3xl border border-border px-6 py-12 sm:px-10 sm:py-16"',
    );
    expect(html).toContain(
      "Daffodil International University · Software Engineering",
    );
    expect(html).toContain('<h1 class="display-title mt-4">Build. Compete. Belong.</h1>');
    expect(html).toContain('href="/join"');
    expect(html).toContain("Join the club");
    expect(html).toContain('href="/events"');
    expect(html).toContain("Explore events");
    expect(html).toContain('href="/verify"');
    expect(html).toContain("Verify a certificate");

    for (const value of ["1,200+", "25+", "80+", "150+"]) {
      expect(html).toContain(`<span class="sr-only">${value}</span>`);
    }
    for (const label of ["Members", "Hackathons", "Workshops", "Projects"]) {
      expect(html).toContain(label);
    }
    expect(html).toContain('<h2 id="impact-heading" class="section-title">Our impact</h2>');
    expect(html).toContain('<h2 id="manifesto-heading" class="section-title">What we stand for</h2>');
    for (const title of ["Learn by building", "Compete together", "Give back"]) {
      expect(html).toContain(title);
    }

    expect(html).toContain(`class="${HERO_BANNER_CLASS}"`);
    expect(html).toContain('<span class="sr-only">Loading next event</span>');
    expect(html).toContain(
      'class="min-h-[1130px] sm:min-h-[850px] lg:min-h-[630px]"',
    );
    expect(html).toContain('<span class="sr-only">Loading highlights</span>');
    expect(html.match(/role="status"/g)).toHaveLength(2);

    const page = source("HomePage.tsx");
    expect(page).toContain('apiGet<dto.HomeHighlightsDto>("/api/home/highlights")');
    expect(page).not.toContain("next/link");
    expect(page).not.toContain("Suspense");
  });

  it("renders the next event banner with UTC en-GB date and seat count", () => {
    const html = render(createElement(HeroEventBanner, { highlights }));

    expect(html).toContain(`<aside aria-label="Next event" class="${HERO_BANNER_CLASS}">`);
    expect(html).toContain('<p class="font-mono text-xs font-bold uppercase tracking-[0.2em]">Next event</p>');
    expect(html).toContain("DIU Hackathon 2026");
    expect(html).toContain("HACKATHON");
    expect(html).toContain("10 Dec 2026");
    expect(html).toContain("12 seats left");
    expect(html).toContain('href="/events/hackathon-2026"');
    expect(html).toContain("Event details →");
    expect(html).not.toContain("Happening now");
  });

  it("marks a started or exactly-current event as happening now and shows Full when sold out", () => {
    const ongoing: dto.HomeHighlightsDto = {
      ...highlights,
      nextEvent: {
        ...event,
        startsAt: "2026-11-28T09:00:00.000Z",
        capacity: 10,
        seatsTaken: 10,
      },
    };
    const html = render(createElement(HeroEventBanner, { highlights: ongoing }));
    expect(html).toContain("Happening now");
    expect(html).toContain("Full");

    const boundary: dto.HomeHighlightsDto = {
      ...highlights,
      nextEvent: { ...event, startsAt: NOW },
    };
    expect(render(createElement(HeroEventBanner, { highlights: boundary }))).toContain("Happening now");
  });

  it("renders the empty next event banner", () => {
    const html = render(createElement(HeroEventBanner, { highlights: { ...highlights, nextEvent: null } }));

    expect(html).toContain("Nothing scheduled");
    expect(html).toContain('href="/events"');
    expect(html).toContain("Browse events →");
  });

  it("renders upcoming events and wings with reference classes and links", () => {
    const html = render(createElement(HomeHighlights, { highlights }));

    expect(html).toContain('<h2 id="home-events-heading" class="section-title">Coming up next</h2>');
    expect(html).toContain('<ul class="stagger-in grid gap-4 md:grid-cols-3">');
    expect(html).toContain('<li class="card-lift rounded-2xl border border-border bg-card p-5">');
    expect(html).toContain("12 seats left");
    expect(html).toContain('<h3 class="mt-4 font-heading text-2xl leading-tight tracking-wide">DIU Hackathon 2026</h3>');
    expect(html).toContain("10 Dec 2026");
    expect(html).toContain('href="/events/hackathon-2026"');
    expect(html).toContain('href="/events"');
    expect(html).toContain("All events &amp; courses →");

    expect(html).toContain('<h2 id="home-wings-heading" class="section-title">Find your wing</h2>');
    expect(html).toContain('<ul class="stagger-in grid gap-4 sm:grid-cols-2 lg:grid-cols-3">');
    expect(html).toContain("Competitive Programming");
    expect(html).toContain("Train as a team for ICPC, NCPC and national contests.");
    expect(html).toContain('href="/wings/competitive-programming"');
    expect(html).toContain("Meet the wing →");
  });

  it("renders both empty states and the Full pill", () => {
    const html = render(
      createElement(HomeHighlights, {
        highlights: { ...highlights, upcoming: [], wings: [] },
      }),
    );
    expect(html).toContain("No upcoming events published yet. Check back soon.");
    expect(html).toContain("Wings are being set up. Check back soon.");

    const full = render(
      createElement(HomeHighlights, {
        highlights: { ...highlights, upcoming: [{ ...event, seatsTaken: event.capacity }] },
      }),
    );
    expect(full).toContain('<span class="pill border-destructive/40 text-destructive">Full</span>');
  });
});
