import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { apiGet, ApiError } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";
import { PageHero } from "../../shared/ui/PageHero";
import { SectionTitle } from "../../shared/ui/SectionTitle";

type WingsState =
  | { kind: "loading" }
  | { kind: "ready"; wings: dto.WingDetailDto[] }
  | { kind: "error"; message: string };

export function wingsMessageFor(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : fallback;
}

export function WingList({ wings }: { wings: readonly dto.WingDetailDto[] }) {
  if (wings.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
        No wings have been published yet.
      </p>
    );
  }

  return (
    <ul className="stagger-in grid gap-5 md:grid-cols-2">
      {wings.map((wing, index) => {
        const lead = wing.roster.find((entry) => entry.role === "LEAD");
        const cores = wing.roster.filter((entry) => entry.role === "CORE");
        return (
          <li
            key={wing.id}
            className="card-lift relative overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-sm"
          >
            <span
              aria-hidden="true"
              className="absolute -right-3 -top-5 font-heading text-8xl text-primary/10"
            >
              0{index + 1}
            </span>
            <p className="pill relative">{wing.roster.length} members</p>
            <h3 className="relative mt-4 font-heading text-2xl tracking-wide">{wing.name}</h3>
            <p className="relative mt-2 text-sm leading-relaxed text-muted-foreground">{wing.description}</p>
            {wing.responsibilities.length > 0 ? (
              <ul className="relative mt-4 space-y-1.5 text-sm">
                {wing.responsibilities.slice(0, 3).map((item) => (
                  <li key={item} className="flex gap-2">
                    <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
                    {item}
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="relative mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <p className="text-xs text-muted-foreground">
                {lead ? (
                  <>
                    Lead · <strong className="text-foreground">{lead.name}</strong>
                  </>
                ) : (
                  "Lead to be announced"
                )}
                {cores.length > 0 ? ` · ${cores.length} core` : ""}
              </p>
              <Link
                to={`/wings/${wing.slug}`}
                className="inline-flex items-center gap-1 rounded-md text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                View wing <ArrowUpRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function WingsLoadingView() {
  return (
    <div className="space-y-3" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading wings…</span>
      {[0, 1, 2].map((key) => (
        <div key={key} className="h-24 animate-pulse border-2 border-border bg-muted motion-reduce:animate-none" />
      ))}
    </div>
  );
}

export function WingsErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="border-2 border-destructive bg-card p-6" role="alert">
      <p className="font-semibold text-destructive">Could not load the wings: {message}</p>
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

/** Module 03 index: the public option list is expanded to the detail DTO for full cards. */
export function WingsPage() {
  const [state, setState] = useState<WingsState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    apiGet<{ wings: dto.WingOptionDto[] }>("/api/wings")
      .then(async ({ wings }) => {
        const details = await Promise.all(
          wings.map((wing) => apiGet<dto.WingDetailDto>(`/api/wings/${encodeURIComponent(wing.slug)}`)),
        );
        if (active) setState({ kind: "ready", wings: details });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: wingsMessageFor(error, "Could not load wings") });
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  return (
    <div className="space-y-10">
      <PageHero
        eyebrow="Five wings · one club"
        title="Find your people"
        description="Each wing runs its own sessions, projects and contests. Join the one you love — or several."
      />

      <section aria-labelledby="wings-heading" className="space-y-5">
        <SectionTitle id="wings-heading">Explore the wings</SectionTitle>
        {state.kind === "loading" ? <WingsLoadingView /> : null}
        {state.kind === "error" ? (
          <WingsErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
        ) : null}
        {state.kind === "ready" ? <WingList wings={state.wings} /> : null}
      </section>
    </div>
  );
}
