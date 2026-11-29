import { useEffect, useState } from "react";
import { BookOpen } from "lucide-react";
import { apiGet, ApiError } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";
import { PageHero } from "../../shared/ui/PageHero";
import { SectionTitle } from "../../shared/ui/SectionTitle";

type MagazineState =
  | { kind: "loading" }
  | { kind: "ready"; issues: dto.MagazineIssueDto[] }
  | { kind: "error"; message: string };

export function magazineMessageFor(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : fallback;
}

function shortDate(value: string): string {
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function MagazineIssueList({ issues }: { issues: readonly dto.MagazineIssueDto[] }) {
  if (issues.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
        No magazine issues have been published yet. Check back soon.
      </p>
    );
  }

  return (
    <ul className="stagger-in grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {issues.map((issue) => (
        <li key={issue.id} className="card-lift overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          {issue.coverUrl ? (
            <img src={issue.coverUrl} alt="" className="h-44 w-full border-b border-border object-cover" />
          ) : (
            <div className="flex h-44 w-full items-center justify-center border-b border-border bg-muted" aria-hidden="true">
              <BookOpen className="size-10 text-primary" />
            </div>
          )}
          <div className="p-5">
            <div className="flex flex-wrap gap-2">
              <span className="pill">Issue {issue.number}</span>
              {issue.featured ? <span className="pill border-primary/40 text-primary">Featured</span> : null}
            </div>
            <h3 className="mt-4 font-heading text-2xl leading-tight tracking-wide">{issue.title}</h3>
            {issue.publishedAt ? (
              <p className="mt-2 text-xs font-medium text-primary tabular-nums">{shortDate(issue.publishedAt)}</p>
            ) : null}
            <a
              href={`/magazine/${issue.id}`}
              className="mt-5 inline-block rounded-md text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Read this issue →
            </a>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function MagazineLoadingView() {
  return (
    <div className="space-y-3" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading magazine…</span>
      {[0, 1, 2].map((key) => (
        <div key={key} className="h-24 animate-pulse border-2 border-border bg-muted motion-reduce:animate-none" />
      ))}
    </div>
  );
}

export function MagazineErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="border-2 border-destructive bg-card p-6" role="alert">
      <p className="font-semibold text-destructive">Could not load the magazine: {message}</p>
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

/** Module 06: the API supplies published issues in featured-first, newest-first order. */
export function MagazinePage() {
  const [state, setState] = useState<MagazineState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    apiGet<{ issues: dto.MagazineIssueDto[] }>("/api/magazine")
      .then((data) => {
        if (active) setState({ kind: "ready", issues: data.issues });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: magazineMessageFor(error, "Could not load the magazine") });
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  return (
    <div className="space-y-10">
      <PageHero
        eyebrow="Publications"
        title="DIU SEC magazine"
        description="Every issue, from first draft to flagship release — written, edited and designed by club members."
      />

      <section aria-labelledby="issues-heading" className="space-y-5">
        <SectionTitle id="issues-heading">All issues</SectionTitle>
        {state.kind === "loading" ? <MagazineLoadingView /> : null}
        {state.kind === "error" ? (
          <MagazineErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
        ) : null}
        {state.kind === "ready" ? <MagazineIssueList issues={state.issues} /> : null}
      </section>
    </div>
  );
}
