import { useEffect, useState } from "react";
import { apiGet, ApiError } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";

type MagazineState =
  | { kind: "loading" }
  | { kind: "ready"; issues: dto.MagazineIssueDto[] }
  | { kind: "error"; message: string };

export function magazineMessageFor(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : fallback;
}

export function MagazineIssueList({ issues }: { issues: readonly dto.MagazineIssueDto[] }) {
  if (issues.length === 0) {
    return (
      <p className="border-2 border-border bg-muted p-6" role="status">
        No magazine issues have been published yet.
      </p>
    );
  }

  return (
    <ul className="stagger-in grid gap-5 sm:grid-cols-2">
      {issues.map((issue) => (
        <li key={issue.id} className="card-lift space-y-3 border-2 border-foreground bg-card p-5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="pill">Issue {issue.number}</span>
            {issue.featured ? <span className="pill">Featured</span> : null}
          </div>
          {issue.coverUrl ? (
            <img
              src={issue.coverUrl}
              alt=""
              width={480}
              height={270}
              className="h-48 w-full border-2 border-foreground object-cover"
            />
          ) : null}
          <h2 className="font-heading text-2xl tracking-wide">
            <a href={`/magazine/${issue.id}`} className="link-underline">
              {issue.title}
            </a>
          </h2>
          {issue.publishedAt ? (
            <time dateTime={issue.publishedAt} className="font-mono text-xs uppercase tracking-wide">
              {issue.publishedAt.slice(0, 10)}
            </time>
          ) : null}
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
    <section className="space-y-8">
      <header className="hero-surface border-2 border-foreground p-6 sm:p-10">
        <p className="eyebrow font-mono text-xs uppercase tracking-widest">06 · Magazine</p>
        <h1 className="page-title mt-2">The SEC magazine</h1>
        <p className="lead-text mt-4">Browse club issues and the articles our members have written.</p>
      </header>

      {state.kind === "loading" ? <MagazineLoadingView /> : null}
      {state.kind === "error" ? (
        <MagazineErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
      ) : null}
      {state.kind === "ready" ? <MagazineIssueList issues={state.issues} /> : null}
    </section>
  );
}
