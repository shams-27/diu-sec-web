import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiGet } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";
import { SectionTitle } from "../../shared/ui/SectionTitle";
import { StatNumber } from "../../shared/ui/StatNumber";
import { HeroEventBanner, HERO_BANNER_CLASS } from "./HeroEventBanner";
import { HomeHighlights } from "./HomeHighlights";

type HomeState =
  | { kind: "loading" }
  | { kind: "ready"; highlights: dto.HomeHighlightsDto }
  | { kind: "error"; message: string };

const IMPACT = [
  { value: "1,200+", label: "Members" },
  { value: "25+", label: "Hackathons" },
  { value: "80+", label: "Workshops" },
  { value: "150+", label: "Projects" },
];

const MANIFESTO = [
  {
    title: "Learn by building",
    body: "Workshops, courses and hackathons turn lectures into skills you can show, ship and defend.",
  },
  {
    title: "Compete together",
    body: "Our competitive programming and security wings train as teams for ICPC, NCPC and national contests.",
  },
  {
    title: "Give back",
    body: "Seniors mentor freshers, share roadmaps and open-source everything we can, so nobody starts alone.",
  },
];

export function HomePage() {
  const [state, setState] = useState<HomeState>({ kind: "loading" });

  useEffect(() => {
    let active = true;
    apiGet<dto.HomeHighlightsDto>("/api/home/highlights")
      .then((highlights) => {
        if (active) setState({ kind: "ready", highlights });
      })
      .catch((error: unknown) => {
        if (active) {
          setState({
            kind: "error",
            message: error instanceof Error ? error.message : "Could not load highlights",
          });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-16">
      <section className="hero-surface relative overflow-hidden rounded-3xl border border-border px-6 py-12 sm:px-10 sm:py-16">
        <div className="dot-grid pointer-events-none absolute -right-12 -top-12 size-56 opacity-40" aria-hidden="true" />
        <div className="relative max-w-3xl">
          <p className="eyebrow">Daffodil International University · Software Engineering</p>
          <h1 className="display-title mt-4">Build. Compete. Belong.</h1>
          <p className="lead-text mt-5">
            We are DIU SEC — a student-led community turning coursework into real products, contest wins and lifelong
            peers. Five wings, one club, open to every SWE student at DIU.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/join"
              className="rounded-md bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition-colors duration-200 hover:bg-primary/90 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Join the club
            </Link>
            <Link
              to="/events"
              className="rounded-md border border-border bg-card px-6 py-3 text-sm font-semibold transition-colors duration-200 hover:bg-muted motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Explore events
            </Link>
            <Link
              to="/verify"
              className="rounded-md border border-border bg-card px-6 py-3 text-sm font-semibold transition-colors duration-200 hover:bg-muted motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Verify a certificate
            </Link>
          </div>
        </div>
        {state.kind === "ready" ? (
          <HeroEventBanner highlights={state.highlights} />
        ) : state.kind === "error" ? (
          <p role="alert" className={HERO_BANNER_CLASS}>
            Could not load the next event: {state.message}
          </p>
        ) : (
          <div role="status" aria-live="polite" className={HERO_BANNER_CLASS}>
            <span className="sr-only">Loading next event</span>
          </div>
        )}
      </section>

      <section aria-labelledby="impact-heading" className="space-y-5">
        <SectionTitle id="impact-heading">Our impact</SectionTitle>
        <dl className="brutal-stats stagger-in grid grid-cols-2 gap-4 md:grid-cols-4">
          {IMPACT.map((item) => (
            <div key={item.label} className="card-lift rounded-2xl border border-border bg-card p-4 shadow-sm">
              <dt className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{item.label}</dt>
              <dd className="stat-value mt-3">
                <StatNumber value={item.value} />
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="manifesto-heading" className="space-y-5">
        <SectionTitle id="manifesto-heading">What we stand for</SectionTitle>
        <div className="stagger-in grid gap-4 md:grid-cols-3">
          {MANIFESTO.map((item, index) => (
            <article key={item.title} className="card-lift rounded-2xl border border-border bg-card p-6">
              <p className="font-mono text-xs font-semibold text-primary tabular-nums">0{index + 1}</p>
              <h3 className="mt-3 font-heading text-2xl tracking-wide">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* shortcut: fallback heights match the seeded highlights at these breakpoints; recheck if sections grow. */}
      {state.kind === "ready" ? (
        <HomeHighlights highlights={state.highlights} />
      ) : state.kind === "error" ? (
        <p
          role="alert"
          className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-destructive"
        >
          Could not load highlights: {state.message}
        </p>
      ) : (
        <div role="status" aria-live="polite" className="min-h-[1130px] sm:min-h-[850px] lg:min-h-[630px]">
          <span className="sr-only">Loading highlights</span>
        </div>
      )}
    </div>
  );
}
