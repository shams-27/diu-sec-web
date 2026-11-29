import { Link } from "react-router-dom";
import type { dto } from "../../shared/contracts";
import { SectionTitle } from "../../shared/ui/SectionTitle";

export function HomeHighlights({ highlights }: { highlights: dto.HomeHighlightsDto }) {
  const { upcoming, wings } = highlights;
  return (
    <>
      <section aria-labelledby="home-events-heading" className="space-y-5">
        <SectionTitle id="home-events-heading">Coming up next</SectionTitle>
        {upcoming.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
            No upcoming events published yet. Check back soon.
          </p>
        ) : (
          <ul className="stagger-in grid gap-4 md:grid-cols-3">
            {upcoming.map((event) => (
              <li key={event.id} className="card-lift rounded-2xl border border-border bg-card p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="pill">{event.type.replace("_", " ")}</span>
                  {event.capacity > event.seatsTaken ? (
                    <span className="pill">{event.capacity - event.seatsTaken} seats left</span>
                  ) : (
                    <span className="pill border-destructive/40 text-destructive">Full</span>
                  )}
                </div>
                <h3 className="mt-4 font-heading text-2xl leading-tight tracking-wide">{event.title}</h3>
                <p className="mt-1 text-xs font-medium text-primary tabular-nums">
                  {new Date(event.startsAt).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    timeZone: "UTC",
                  })}
                </p>
                <Link
                  to={`/events/${event.slug}`}
                  className="mt-4 inline-block rounded-md text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Event details →
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Link
          to="/events"
          className="inline-block rounded-md text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          All events & courses →
        </Link>
      </section>

      <section aria-labelledby="home-wings-heading" className="space-y-5">
        <SectionTitle id="home-wings-heading">Find your wing</SectionTitle>
        {wings.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
            Wings are being set up. Check back soon.
          </p>
        ) : (
          <ul className="stagger-in grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {wings.map((wing) => (
              <li key={wing.id} className="card-lift rounded-2xl border border-border bg-card p-5">
                <h3 className="font-heading text-2xl tracking-wide">{wing.name}</h3>
                <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{wing.description}</p>
                <Link
                  to={`/wings/${wing.slug}`}
                  className="mt-4 inline-block rounded-md text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Meet the wing →
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
