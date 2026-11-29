import { useEffect, useState } from "react";
import { apiGet, ApiError } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";

type WingsState =
  | { kind: "loading" }
  | { kind: "ready"; wings: dto.WingOptionDto[] }
  | { kind: "error"; message: string };

export function wingsMessageFor(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : fallback;
}

/** Module 03 index: the public picker payload already has each wing's detail slug. */
export function WingList({ wings }: { wings: readonly dto.WingOptionDto[] }) {
  if (wings.length === 0) {
    return (
      <p className="border-2 border-border bg-muted p-6" role="status">
        No wings are available.
      </p>
    );
  }

  return (
    <ul className="stagger-in grid gap-5 md:grid-cols-2">
      {wings.map((wing) => (
        <li key={wing.id}>
          <a
            href={`/wings/${encodeURIComponent(wing.slug)}`}
            className="card-lift block border-2 border-foreground bg-card p-5"
          >
            <h2 className="font-heading text-2xl tracking-wide">{wing.name}</h2>
            <span className="link-underline mt-3 inline-block font-mono text-xs font-semibold uppercase tracking-wide text-primary">
              View wing
            </span>
          </a>
        </li>
      ))}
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

export function WingsPage() {
  const [state, setState] = useState<WingsState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    apiGet<{ wings: dto.WingOptionDto[] }>("/api/wings")
      .then((data) => {
        if (active) setState({ kind: "ready", wings: data.wings });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: wingsMessageFor(error, "Could not load wings") });
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  return (
    <section className="space-y-8">
      <header className="hero-surface border-2 border-foreground p-6 sm:p-10">
        <p className="eyebrow font-mono text-xs uppercase tracking-widest">03 · Wings</p>
        <h1 className="page-title mt-2">Find your wing</h1>
        <p className="lead-text mt-4">
          Five specialist wings run DIU SEC&apos;s contests, builds, research, security work and design.
        </p>
      </header>

      {state.kind === "loading" ? <WingsLoadingView /> : null}
      {state.kind === "error" ? (
        <WingsErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
      ) : null}
      {state.kind === "ready" ? <WingList wings={state.wings} /> : null}
    </section>
  );
}
