import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  EventList,
  EventTabs,
  EventsErrorView,
  EventsLoadingView,
  SeatCounter,
  eventsMessageFor,
  filterEventsByTab,
} from "../src/features/events/EventsPage";
import {
  EventDetailErrorView,
  EventDetailLoadingView,
  EventDetailView,
  RegistrationForm,
} from "../src/features/events/EventDetailPage";
import {
  AdminEventForm,
  AdminEventsView,
  canWriteEvent,
} from "../src/features/events/AdminEventsPage";
import { CheckInView, submitCheckIn } from "../src/features/events/AdminCheckInPage";
import { apiGet, ApiError } from "../src/shared/api/client";
import type { dto, SessionUser } from "../src/shared/contracts";

const NOW = new Date("2026-12-01T00:00:00.000Z");

const upcoming: dto.EventDto = {
  id: "event-1",
  type: "HACKATHON",
  slug: "hackathon-2026",
  title: "DIU Hackathon 2026",
  description: "Build something great with your team.",
  syllabus: { schedule: ["Day 1", "Day 2"], rules: "Bring a laptop" },
  startsAt: "2026-12-10T09:00:00.000Z",
  endsAt: "2026-12-11T17:00:00.000Z",
  capacity: 20,
  seatsTaken: 8,
  status: "PUBLISHED",
  wingId: "wing-1",
};

const past: dto.EventDto = {
  ...upcoming,
  id: "event-2",
  type: "WORKSHOP",
  slug: "web-workshop-2025",
  title: "Web Workshop 2025",
  syllabus: null,
  startsAt: "2025-11-10T09:00:00.000Z",
  endsAt: "2025-11-10T17:00:00.000Z",
  capacity: 20,
  seatsTaken: 20,
};

const ongoing: dto.EventDto = {
  ...upcoming,
  id: "event-3",
  slug: "ongoing-hackathon",
  title: "Ongoing Hackathon",
  startsAt: "2026-11-30T09:00:00.000Z",
  endsAt: "2026-12-02T17:00:00.000Z",
};

const registration: dto.RegistrationDto = {
  id: "reg-1",
  eventId: upcoming.id,
  name: "Ada Lovelace",
  email: "ada@diu.edu.bd",
  status: "CONFIRMED",
  qrToken: "QR-ABC123",
  checkedInAt: null,
  createdAt: "2026-11-20T10:00:00.000Z",
};

const result: dto.RegistrationResultDto = {
  registration,
  qrDataUrl: "data:image/png;base64,AAAA",
};

const wing: dto.WingOptionDto = { id: "wing-1", slug: "competitive-programming", name: "Competitive Programming" };

const wingLead: SessionUser = {
  sub: "lead@diu.edu.bd",
  email: "lead@diu.edu.bd",
  name: "Wing Lead",
  id: "user-1",
  role: "WING_LEAD",
  wingId: "wing-1",
};

describe("events views", () => {
  it("filters upcoming and past tabs on the client", () => {
    expect(filterEventsByTab([past, upcoming], "upcoming", NOW).map((event) => event.slug)).toEqual([upcoming.slug]);
    expect(filterEventsByTab([past, upcoming], "past", NOW).map((event) => event.slug)).toEqual([past.slug]);

    const tabs = renderToStaticMarkup(createElement(EventTabs, { tab: "past", onChange: vi.fn() }));
    expect(tabs).toContain("Upcoming");
    expect(tabs).toContain("Past");
    expect(tabs.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(tabs).toMatch(/aria-pressed="true"[^>]*>Past/);
  });

  it("keeps a started, ongoing event in the upcoming tab and sorts by start time", () => {
    expect(filterEventsByTab([upcoming, past, ongoing], "upcoming", NOW).map((event) => event.slug)).toEqual([
      ongoing.slug,
      upcoming.slug,
    ]);
    expect(filterEventsByTab([upcoming, past, ongoing], "past", NOW).map((event) => event.slug)).toEqual([past.slug]);
  });

  it("renders shared loading, empty and retryable error states", async () => {
    const loading = renderToStaticMarkup(createElement(EventsLoadingView));
    const empty = renderToStaticMarkup(createElement(EventList, { events: [] }));
    expect(loading).toContain('aria-busy="true"');
    expect(loading).toContain("Loading events…");
    expect(empty).toContain("No events are available.");

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("nope", { status: 500 })));
    let message = "";
    try {
      await apiGet("/api/events");
    } catch (error) {
      message = eventsMessageFor(error, "Could not load events");
    } finally {
      vi.unstubAllGlobals();
    }
    const errorHtml = renderToStaticMarkup(createElement(EventsErrorView, { message, onRetry: vi.fn() }));
    expect(message).toContain("API request failed: 500");
    expect(errorHtml).toContain("API request failed: 500");
    expect(errorHtml).toContain("Retry");
  });

  it("renders the seat counter as remaining capacity", () => {
    const html = renderToStaticMarkup(createElement(SeatCounter, { capacity: 20, seatsTaken: 8 }));
    expect(html).toContain("12 seats left");

    const list = renderToStaticMarkup(createElement(EventList, { events: [upcoming] }));
    expect(list).toContain("12 seats left");
    expect(list).toContain(`href="/events/${upcoming.slug}"`);
  });

  it("exposes a native syllabus dialog on the event detail", () => {
    const html = renderToStaticMarkup(createElement(EventDetailView, { event: upcoming }));
    expect(html).toContain("<dialog");
    expect(html).toContain("Syllabus");
    expect(html).toContain("Day 1");
    expect(html).toContain("Bring a laptop");

    const withoutSyllabus = renderToStaticMarkup(
      createElement(EventDetailView, { event: { ...upcoming, syllabus: null } }),
    );
    expect(withoutSyllabus).not.toContain("<dialog");
  });

  it("shows the returned QR image and API error text on the registration form", () => {
    const form = renderToStaticMarkup(createElement(RegistrationForm, { event: upcoming }));
    expect(form).toContain('name="name"');
    expect(form).toContain('name="email"');
    expect(form).toContain("12 seats left");

    const success = renderToStaticMarkup(createElement(RegistrationForm, { event: upcoming, result }));
    expect(success).toContain('src="data:image/png;base64,AAAA"');
    expect(success).toContain('href="data:image/png;base64,AAAA"');
    expect(success).toContain('download="QR-ABC123.png"');
    expect(success).toContain('aria-label="Download registration QR code for Ada Lovelace"');
    expect(success).toContain("QR-ABC123");
    expect(success).toContain("Ada Lovelace");

    const message = eventsMessageFor(
      new ApiError(409, "HTTP_ERROR", "You are already registered for this event."),
      "Could not register",
    );
    const failure = renderToStaticMarkup(createElement(RegistrationForm, { event: upcoming, error: message }));
    expect(failure).toContain('role="alert"');
    expect(failure).toContain("You are already registered for this event.");
  });

  it("renders detail loading and error states", () => {
    const loading = renderToStaticMarkup(createElement(EventDetailLoadingView));
    const error = renderToStaticMarkup(
      createElement(EventDetailErrorView, { message: "Event not found", onRetry: vi.fn() }),
    );
    expect(loading).toContain('aria-busy="true"');
    expect(loading).toContain("Loading event…");
    expect(error).toContain("Event not found");
    expect(error).toContain("Retry");
  });

  it("posts the exact check-in body and keeps a manual token field", async () => {
    let sentUrl = "";
    let sentBody: unknown = null;
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation((url: string, init?: RequestInit) => {
        sentUrl = url;
        sentBody = JSON.parse(String(init?.body));
        return Promise.resolve(
          new Response(JSON.stringify({ checkedIn: "Ada Lovelace" }), {
            status: 200,
            headers: { "content-type": "application/json" },
          }),
        );
      }),
    );
    const checked = await submitCheckIn(upcoming.id, "QR-ABC123");
    vi.unstubAllGlobals();

    expect(checked.checkedIn).toBe("Ada Lovelace");
    expect(sentUrl).toContain(`/api/admin/events/${upcoming.id}/checkin`);
    expect(sentBody).toEqual({ eventId: upcoming.id, qrToken: "QR-ABC123" });

    const view = renderToStaticMarkup(
      createElement(CheckInView, {
        event: upcoming,
        registrations: [registration],
        result: "Ada Lovelace",
        scannerError: "Camera unavailable — enter the token manually.",
      }),
    );
    expect(view).toContain('name="qrToken"');
    expect(view).toContain("QR-ABC123");
    expect(view).toContain("Ada Lovelace");
    expect(view).toContain("Camera unavailable");
  });

  it("exposes admin form fields and scopes wing-lead writes", () => {
    const form = renderToStaticMarkup(createElement(AdminEventForm, { event: upcoming, wings: [wing] }));
    for (const name of ["type", "title", "description", "startsAt", "capacity", "status"]) {
      expect(form).toContain(`name="${name}"`);
    }

    expect(canWriteEvent(wingLead, upcoming)).toBe(true);
    expect(canWriteEvent(wingLead, { ...upcoming, wingId: "wing-2" })).toBe(false);
    expect(canWriteEvent({ ...wingLead, role: "GENERAL_SECRETARY" }, { ...upcoming, wingId: "wing-2" })).toBe(true);

    const readOnly = renderToStaticMarkup(
      createElement(AdminEventForm, { event: { ...upcoming, wingId: "wing-2" }, wings: [wing], canWrite: false }),
    );
    expect(readOnly).toContain("Read only");

    const list = renderToStaticMarkup(createElement(AdminEventsView, { events: [upcoming], user: wingLead }));
    expect(list).toContain("DIU Hackathon 2026");
    expect(list).toContain(`href="/admin/events/${upcoming.id}/checkin"`);
  });

  it("disables decision buttons while an admin event action is busy", () => {
    const html = renderToStaticMarkup(
      createElement(AdminEventsView, { events: [upcoming], user: wingLead, busy: true, onDecision: vi.fn() }),
    );
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Publish<\/button>/);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Archive<\/button>/);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Unarchive<\/button>/);
  });
});
