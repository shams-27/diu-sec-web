import { RESOURCE_TYPES } from "@diu-sec/contracts";
import { useEffect, useState } from "react";
import { apiGet, ApiError } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";

type ResourcesState =
  | { kind: "loading" }
  | { kind: "ready"; resources: dto.ResourceDto[] }
  | { kind: "error"; message: string };

export function resourcesMessageFor(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : fallback;
}

/** One optional type is the whole public filter; the API matches exact values. */
export function resourcesUrl(type: string): string {
  const trimmed = type.trim();
  return trimmed ? `/api/resources?type=${encodeURIComponent(trimmed)}` : "/api/resources";
}

export function ResourceTypeFilter({
  value,
  onChange,
}: {
  value: string;
  onChange?: (type: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Filter resources by type">
      {["", ...RESOURCE_TYPES].map((type) => (
        <button
          key={type || "all"}
          type="button"
          value={type}
          aria-pressed={value === type}
          onClick={() => onChange?.(type)}
          className="border-2 border-foreground bg-card px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wide aria-pressed:bg-primary aria-pressed:text-primary-foreground"
        >
          {type || "All"}
        </button>
      ))}
    </div>
  );
}

/** The API already orders resources newest first; cards preserve that order. */
export function ResourceList({ resources }: { resources: readonly dto.ResourceDto[] }) {
  if (resources.length === 0) {
    return (
      <p className="border-2 border-border bg-muted p-6" role="status">
        No resources have been published yet.
      </p>
    );
  }

  return (
    <ul className="stagger-in grid gap-5 md:grid-cols-2">
      {resources.map((resource) => (
        <li key={resource.id} className="card-lift space-y-3 border-2 border-foreground bg-card p-5">
          <span className="pill">{resource.type}</span>
          <h2 className="font-heading text-2xl tracking-wide">{resource.title}</h2>
          {resource.tags.length > 0 ? (
            <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
              {resource.tags.join(" · ")}
            </p>
          ) : null}
          <a href={resource.url} target="_blank" rel="noreferrer" className="link-underline text-primary">
            Open resource
          </a>
        </li>
      ))}
    </ul>
  );
}

export function ResourcesLoadingView() {
  return (
    <div className="space-y-3" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading resources…</span>
      {[0, 1, 2].map((key) => (
        <div key={key} className="h-24 animate-pulse border-2 border-border bg-muted motion-reduce:animate-none" />
      ))}
    </div>
  );
}

export function ResourcesErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="border-2 border-destructive bg-card p-6" role="alert">
      <p className="font-semibold text-destructive">Could not load the resources: {message}</p>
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

/** Module 11: CP sheets, roadmaps, repos and interview guides with an optional type filter. */
export function ResourcesPage() {
  const [state, setState] = useState<ResourcesState>({ kind: "loading" });
  const [type, setType] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    apiGet<{ resources: dto.ResourceDto[] }>(resourcesUrl(type))
      .then((data) => {
        if (active) setState({ kind: "ready", resources: data.resources });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: resourcesMessageFor(error, "Could not load resources") });
      });
    return () => {
      active = false;
    };
  }, [type, attempt]);

  return (
    <section className="space-y-8">
      <header className="hero-surface border-2 border-foreground p-6 sm:p-10">
        <p className="eyebrow font-mono text-xs uppercase tracking-widest">11 · Resources</p>
        <h1 className="page-title mt-2">Resources</h1>
        <p className="lead-text mt-4">CP sheets, roadmaps, GitHub repos and interview guides curated by the club.</p>
      </header>

      <ResourceTypeFilter value={type} onChange={setType} />
      {state.kind === "loading" ? <ResourcesLoadingView /> : null}
      {state.kind === "error" ? (
        <ResourcesErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
      ) : null}
      {state.kind === "ready" ? <ResourceList resources={state.resources} /> : null}
    </section>
  );
}
