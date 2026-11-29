import { useEffect, useState } from "react";
import { HOF_CATEGORIES } from "@diu-sec/contracts";
import { apiGet, ApiError } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";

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

export function HallOfFameCategoryFilter({
  value,
  onChange,
}: {
  value: string;
  onChange?: (category: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Filter hall of fame by category">
      {["", ...HOF_CATEGORIES].map((category) => (
        <button
          key={category || "all"}
          type="button"
          value={category}
          aria-pressed={value === category}
          onClick={() => onChange?.(category)}
          className="border-2 border-foreground bg-card px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wide aria-pressed:bg-primary aria-pressed:text-primary-foreground"
        >
          {category || "All"}
        </button>
      ))}
    </div>
  );
}

export function HallOfFameCards({ entries }: { entries: readonly dto.HallOfFameEntryDto[] }) {
  if (entries.length === 0) {
    return (
      <p className="border-2 border-border bg-muted p-6" role="status">
        No verified hall of fame entries have been published yet.
      </p>
    );
  }

  return (
    <ul className="stagger-in grid gap-5 md:grid-cols-2">
      {entries.map((entry) => (
        <li key={entry.id} className="card-lift space-y-3 border-2 border-foreground bg-card p-5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="pill">{entry.category}</span>
            <span className="pill">{entry.year}</span>
          </div>
          {entry.imageUrl ? (
            <img
              src={entry.imageUrl}
              alt=""
              width={480}
              height={270}
              className="h-48 w-full border-2 border-foreground object-cover"
            />
          ) : null}
          <h2 className="font-heading text-2xl tracking-wide">{entry.personName}</h2>
          <p className="font-semibold">{entry.title}</p>
          {entry.description ? <p className="text-sm text-muted-foreground">{entry.description}</p> : null}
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
    <section className="space-y-8">
      <header className="hero-surface border-2 border-foreground p-6 sm:p-10">
        <p className="eyebrow font-mono text-xs uppercase tracking-widest">07 · Hall of fame</p>
        <h1 className="page-title mt-2">Hall of fame</h1>
        <p className="lead-text mt-4">Celebrate SEC members who competed, won and led beyond DIU.</p>
      </header>

      <HallOfFameCategoryFilter value={category} onChange={setCategory} />
      {state.kind === "loading" ? <HallOfFameLoadingView /> : null}
      {state.kind === "error" ? (
        <HallOfFameErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
      ) : null}
      {state.kind === "ready" ? <HallOfFameCards entries={state.entries} /> : null}
    </section>
  );
}
