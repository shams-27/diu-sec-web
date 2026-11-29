import { Link } from "react-router-dom";
import type { dto } from "../../shared/contracts";

export const HERO_BANNER_CLASS =
  "brutal-callout mt-8 min-h-60 w-full max-w-3xl bg-primary p-5 text-primary-foreground xl:absolute xl:right-10 xl:top-10 xl:mt-0 xl:w-80";

export function HeroEventBanner({ highlights }: { highlights: dto.HomeHighlightsDto }) {
  const { nextEvent, nowIso } = highlights;
  const ongoing = nextEvent ? new Date(nextEvent.startsAt).getTime() <= Date.parse(nowIso) : false;
  const linkClass =
    "mt-4 inline-block border-t-2 border-current pt-2 font-mono text-xs font-bold uppercase focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground";
  return (
    <aside aria-label="Next event" className={HERO_BANNER_CLASS}>
      <p className="font-mono text-xs font-bold uppercase tracking-[0.2em]">Next event</p>
      {nextEvent ? (
        <>
          <p className="mt-3 line-clamp-2 font-heading text-3xl leading-tight xl:text-4xl">{nextEvent.title}</p>
          <p className="mt-3 font-mono text-xs font-bold uppercase tracking-widest">
            {ongoing ? "Happening now" : nextEvent.type.replace("_", " ")}
          </p>
          <p className="mt-2 text-sm tabular-nums">
            {new Date(nextEvent.startsAt).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
              timeZone: "UTC",
            })}
          </p>
          <p className="mt-1 text-sm tabular-nums">
            {nextEvent.capacity > nextEvent.seatsTaken
              ? `${nextEvent.capacity - nextEvent.seatsTaken} seats left`
              : "Full"}
          </p>
          <Link to={`/events/${nextEvent.slug}`} className={linkClass}>
            Event details →
          </Link>
        </>
      ) : (
        <>
          <p className="mt-6 font-heading text-3xl leading-none">Nothing scheduled</p>
          <Link to="/events" className={linkClass}>
            Browse events →
          </Link>
        </>
      )}
    </aside>
  );
}
