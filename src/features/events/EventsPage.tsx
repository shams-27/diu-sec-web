import { useEffect, useState } from "react";
import { apiGet, ApiError } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";
import { PageHero } from "../../shared/ui/PageHero";
import { SectionTitle } from "../../shared/ui/SectionTitle";

type EventsState =
  | { kind: "loading" }
  | { kind: "ready"; events: dto.EventDto[] }
  | { kind: "error"; message: string };

export type EventTab = "upcoming" | "past";

export function eventsMessageFor(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : fallback;
}

/** Both API tabs are fetched once; switching tabs only filters the loaded rows. */
export function filterEventsByTab(
  events: readonly dto.EventDto[],
  tab: EventTab,
  now: Date = new Date(),
): dto.EventDto[] {
  return events
    .filter((event) => {
      const upcoming =
        new Date(event.startsAt).getTime() >= now.getTime() ||
        event.endsAt === null ||
        new Date(event.endsAt).getTime() >= now.getTime();
      return tab === "upcoming" ? upcoming : !upcoming;
    })
    .sort((a, b) =>
      tab === "upcoming" ? a.startsAt.localeCompare(b.startsAt) : b.startsAt.localeCompare(a.startsAt),
    );
}

function shortDate(value: string): string {
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

const chipClass = (active: boolean) =>
  `rounded-full border px-4 py-2 text-sm font-medium capitalize transition-colors duration-200 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
    active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted"
  }`;

export function EventTabs({ tab, onChange }: { tab: EventTab; onChange?: (tab: EventTab) => void }) {
  return (
    <nav aria-label="Event periods" className="flex gap-2">
      {(["upcoming", "past"] as const).map((value) => (
        <a
          key={value}
          href={`/events?tab=${value}`}
          aria-current={tab === value ? "page" : undefined}
          onClick={onChange ? (event) => { event.preventDefault(); onChange(value); } : undefined}
          className={chipClass(tab === value)}
        >
          {value}
        </a>
      ))}
    </nav>
  );
}

export function SeatCounter({ capacity, seatsTaken }: { capacity: number; seatsTaken: number }) {
  const left = Math.max(capacity - seatsTaken, 0);
  return <span className="pill">{left === 0 ? "Full" : `${left} seats left`}</span>;
}

export function EventList({ events, tab = "upcoming" }: { events: readonly dto.EventDto[]; tab?: EventTab }) {
  if (events.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
        No {tab} events yet. Check back soon.
      </p>
    );
  }

  return (
    <ul className="stagger-in grid gap-5 md:grid-cols-2">
      {events.map((event) => {
        const percent = event.capacity > 0 ? Math.min(100, Math.round((event.seatsTaken / event.capacity) * 100)) : 0;
        const full = event.capacity === 0 || event.seatsTaken >= event.capacity;
        return (
          <li key={event.id} className="card-lift rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="pill">{event.type.replace("_", " ")}</span>
              {event.wingName ? <span className="pill">{event.wingName}</span> : null}
              {full ? <span className="pill border-destructive/40 text-destructive">Full</span> : null}
            </div>
            <h3 className="mt-4 font-heading text-2xl leading-tight tracking-wide">{event.title}</h3>
            <p className="mt-1 text-xs font-medium text-primary tabular-nums">{shortDate(event.startsAt)}</p>
            <p className="mt-3 line-clamp-3 text-sm text-muted-foreground">{event.description}</p>
            <div className="mt-5">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{event.seatsTaken} / {event.capacity} seats</span>
                <span>{percent}%</span>
              </div>
              <div
                className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-valuenow={event.seatsTaken}
                aria-valuemin={0}
                aria-valuemax={event.capacity}
                aria-label={`Seats taken for ${event.title}`}
              >
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-300 motion-reduce:transition-none"
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>
            <a
              href={`/events/${event.slug}`}
              className="mt-5 inline-block rounded-md text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Event details →
            </a>
          </li>
        );
      })}
    </ul>
  );
}

export function EventsLoadingView() {
  return (
    <div className="space-y-3" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading events…</span>
      {[0, 1, 2].map((key) => (
        <div key={key} className="h-24 animate-pulse border-2 border-border bg-muted motion-reduce:animate-none" />
      ))}
    </div>
  );
}

export function EventsErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="border-2 border-destructive bg-card p-6" role="alert">
      <p className="font-semibold text-destructive">Could not load the events: {message}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 border-2 border-foreground bg-primary px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary"
        >
          Retry
        </button>
      ) : null}
    </div>
  );
}

/** Module 05: one fetch for both tabs keeps tab switching instant and offline-safe. */
export function EventsPage() {
  const [state, setState] = useState<EventsState>({ kind: "loading" });
  const [tab, setTab] = useState<EventTab>("upcoming");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    Promise.all([
      apiGet<dto.EventsPageDto>("/api/events?tab=upcoming"),
      apiGet<dto.EventsPageDto>("/api/events?tab=past"),
    ])
      .then(([upcoming, past]) => {
        if (active) setState({ kind: "ready", events: [...upcoming.events, ...past.events] });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: eventsMessageFor(error, "Could not load events") });
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  return (
    <div className="space-y-10">
      <PageHero
        eyebrow="Learn by doing"
        title="Events & courses"
        description="Hackathons, hands-on workshops and multi-week courses — built by students, open to students."
      />

      <EventTabs tab={tab} onChange={setTab} />

      <section aria-labelledby="events-heading" className="space-y-5">
        <SectionTitle id="events-heading">{tab === "past" ? "Past events" : "Upcoming events"}</SectionTitle>
        {state.kind === "loading" ? <EventsLoadingView /> : null}
        {state.kind === "error" ? (
          <EventsErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
        ) : null}
        {state.kind === "ready" ? (
          state.events.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
              No {tab} events yet. Check back soon.
            </p>
          ) : (
            <EventList events={filterEventsByTab(state.events, tab)} tab={tab} />
          )
        ) : null}
      </section>
    </div>
  );
}
