import { useEffect, useState } from "react";
import { HOF_CATEGORIES } from "@diu-sec/contracts";
import { Trophy } from "lucide-react";
import { apiGet, ApiError } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";
import { PageHero } from "../../shared/ui/PageHero";
import { SectionTitle } from "../../shared/ui/SectionTitle";

type HallOfFameState =
  | { kind: "loading" }
  | { kind: "ready"; entries: dto.HallOfFameEntryDto[] }
  | { kind: "error"; message: string };

export function hallOfFameMessageFor(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : fallback;
}

/** One optional category is the whole public filter; the API matches exact values. */
export function hallOfFameUrl(category: string): string {
  const trimmed = category.trim();
  return trimmed ? `/api/hall-of-fame?category=${encodeURIComponent(trimmed)}` : "/api/hall-of-fame";
}

const chipClass = (active: boolean) =>
  `rounded-full border px-4 py-2 text-sm font-medium transition-colors duration-200 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
    active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted"
  }`;

export function HallOfFameCategoryFilter({
  value,
  onChange,
}: {
  value: string;
  onChange?: (category: string) => void;
}) {
  return (
    <nav aria-label="Hall of fame categories" className="flex flex-wrap gap-2">
      <a
        href="/hall-of-fame"
        aria-current={value === "" ? "page" : undefined}
        onClick={onChange ? (event) => { event.preventDefault(); onChange(""); } : undefined}
        className={chipClass(value === "")}
      >
        All
      </a>
      {HOF_CATEGORIES.map((category) => (
        <a
          key={category}
          href={`/hall-of-fame?category=${category}`}
          aria-current={value === category ? "page" : undefined}
          onClick={onChange ? (event) => { event.preventDefault(); onChange(category); } : undefined}
          className={chipClass(value === category)}
        >
          {category}
        </a>
      ))}
    </nav>
  );
}

export function HallOfFameCards({ entries }: { entries: readonly dto.HallOfFameEntryDto[] }) {
  if (entries.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
        No verified hall of fame entries have been published yet.
      </p>
    );
  }

  return (
    <ul className="stagger-in grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {entries.map((entry) => (
        <li key={entry.id} className="card-lift rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-start gap-4">
            {entry.imageUrl ? (
              <img src={entry.imageUrl} alt="" className="size-16 shrink-0 rounded-xl border border-border object-cover" />
            ) : (
              <span
                aria-hidden="true"
                className="grid size-16 shrink-0 place-items-center rounded-xl bg-muted font-heading text-2xl text-primary"
              >
                {entry.personName.slice(0, 1)}
              </span>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="pill">{entry.category}</span>
                <span className="text-xs font-medium text-primary tabular-nums">{entry.year}</span>
              </div>
              <h3 className="mt-2 font-heading text-xl leading-tight tracking-wide">{entry.personName}</h3>
              <p className="mt-1 text-sm font-semibold text-primary">{entry.title}</p>
            </div>
          </div>
          {entry.description ? (
            <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{entry.description}</p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function HallOfFameLoadingView() {
  return (
    <div className="space-y-3" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading hall of fame…</span>
      {[0, 1, 2].map((key) => (
        <div key={key} className="h-24 animate-pulse border-2 border-border bg-muted motion-reduce:animate-none" />
      ))}
    </div>
  );
}

export function HallOfFameErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="border-2 border-destructive bg-card p-6" role="alert">
      <p className="font-semibold text-destructive">Could not load the hall of fame: {message}</p>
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

/** Module 07: the API returns verified entries in year-descending, name-ascending order. */
export function HallOfFamePage() {
  const [state, setState] = useState<HallOfFameState>({ kind: "loading" });
  const [category, setCategory] = useState("");
  const [attempt, setAttempt] = useState(0);
  const entries = state.kind === "ready" ? state.entries : [];

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    apiGet<{ entries: dto.HallOfFameEntryDto[] }>(hallOfFameUrl(category))
      .then((data) => {
        if (active) setState({ kind: "ready", entries: data.entries });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: hallOfFameMessageFor(error, "Could not load the hall of fame") });
      });
    return () => {
      active = false;
    };
  }, [category, attempt]);

  return (
    <div className="space-y-10">
      <PageHero
        eyebrow="Hall of fame"
        title="Our achievers"
        description="Contest finalists, hackathon champions, GSoC selections and alumni who carry the SEC name forward."
      >
        <p className="flex items-center gap-2 text-sm font-medium text-primary">
          <Trophy aria-hidden="true" className="size-4" />
          {entries.length} verified {entries.length === 1 ? "entry" : "entries"}
        </p>
      </PageHero>

      <HallOfFameCategoryFilter value={category} onChange={setCategory} />

      <section aria-labelledby="entries-heading" className="space-y-5">
        <SectionTitle id="entries-heading">{category ? `${category} achievers` : "All achievers"}</SectionTitle>
        {state.kind === "loading" ? <HallOfFameLoadingView /> : null}
        {state.kind === "error" ? (
          <HallOfFameErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
        ) : null}
        {state.kind === "ready" ? <HallOfFameCards entries={state.entries} /> : null}
      </section>
    </div>
  );
}
