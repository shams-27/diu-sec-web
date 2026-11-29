import { useEffect, useState } from "react";
import { apiGet, ApiError } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";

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

export function EventTabs({ tab, onChange }: { tab: EventTab; onChange?: (tab: EventTab) => void }) {
  return (
    <div className="flex flex-wrap gap-3" role="group" aria-label="Event period">
      {(["upcoming", "past"] as const).map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={tab === value}
          onClick={() => onChange?.(value)}
          className="border-2 border-foreground bg-card px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide aria-pressed:bg-primary aria-pressed:text-primary-foreground"
        >
          {value === "upcoming" ? "Upcoming" : "Past"}
        </button>
      ))}
    </div>
  );
}

export function SeatCounter({ capacity, seatsTaken }: { capacity: number; seatsTaken: number }) {
  const left = Math.max(capacity - seatsTaken, 0);
  return <span className="pill">{left === 0 ? "Full" : `${left} seats left`}</span>;
}

export function EventList({ events }: { events: readonly dto.EventDto[] }) {
  if (events.length === 0) {
    return (
      <p className="border-2 border-border bg-muted p-6" role="status">
        No events are available.
      </p>
    );
  }

  return (
    <ul className="stagger-in grid gap-5 md:grid-cols-2">
      {events.map((event) => (
        <li key={event.id} className="card-lift space-y-3 border-2 border-foreground bg-card p-5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="pill">{event.type}</span>
            <SeatCounter capacity={event.capacity} seatsTaken={event.seatsTaken} />
          </div>
          <h2 className="font-heading text-2xl tracking-wide">
            <a href={`/events/${event.slug}`} className="link-underline">
              {event.title}
            </a>
          </h2>
          <p className="text-sm text-muted-foreground">{event.description}</p>
          <time dateTime={event.startsAt} className="font-mono text-xs uppercase tracking-wide">
            {event.startsAt.slice(0, 16).replace("T", " ")} UTC
          </time>
        </li>
      ))}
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
    <section className="space-y-8">
      <header className="hero-surface border-2 border-foreground p-6 sm:p-10">
        <p className="eyebrow font-mono text-xs uppercase tracking-widest">05 · Events &amp; courses</p>
        <h1 className="page-title mt-2">Events, courses &amp; workshops</h1>
        <p className="lead-text mt-4">Find your next hackathon, workshop or course and reserve a seat.</p>
      </header>

      {state.kind === "loading" ? <EventsLoadingView /> : null}
      {state.kind === "error" ? (
        <EventsErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
      ) : null}
      {state.kind === "ready" ? (
        <>
          <EventTabs tab={tab} onChange={setTab} />
          <EventList events={filterEventsByTab(state.events, tab)} />
        </>
      ) : null}
    </section>
  );
}
