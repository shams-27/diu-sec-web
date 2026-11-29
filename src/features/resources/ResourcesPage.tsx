import { RESOURCE_TYPES } from "@diu-sec/contracts";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import { apiGet, ApiError } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";
import { PageHero } from "../../shared/ui/PageHero";
import { SectionTitle } from "../../shared/ui/SectionTitle";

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

const chipClass = (active: boolean) =>
  `rounded-full border px-4 py-2 text-sm font-medium transition-colors duration-200 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
    active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted"
  }`;

export function ResourceTypeFilter({ value }: { value: string }) {
  return (
    <nav aria-label="Resource types" className="flex flex-wrap gap-2">
      <a href="/resources" aria-current={value === "" ? "page" : undefined} className={chipClass(value === "")}>
        All
      </a>
      {RESOURCE_TYPES.map((type) => (
        <a
          key={type}
          href={`/resources?type=${type}`}
          aria-current={value === type ? "page" : undefined}
          className={chipClass(value === type)}
        >
          {type}
        </a>
      ))}
    </nav>
  );
}

/** Reference pages show enum order, then title; the public API returns newest first. */
export function ResourceList({ resources }: { resources: readonly dto.ResourceDto[] }) {
  const ordered = [...resources].sort(
    (a, b) =>
      RESOURCE_TYPES.indexOf(a.type as (typeof RESOURCE_TYPES)[number]) -
        RESOURCE_TYPES.indexOf(b.type as (typeof RESOURCE_TYPES)[number]) ||
      a.title.localeCompare(b.title),
  );

  if (ordered.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground" role="status">
        No resources have been published yet.
      </p>
    );
  }

  return (
    <ul className="stagger-in grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {ordered.map((resource) => (
        <li key={resource.id} className="card-lift rounded-2xl border border-border bg-card p-5 shadow-sm">
          <span className="pill">{resource.type}</span>
          <h3 className="mt-3 font-heading text-2xl leading-tight tracking-wide">{resource.title}</h3>
          {resource.tags.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {resource.tags.map((tag) => (
                <span key={tag} className="pill">{tag}</span>
              ))}
            </div>
          ) : null}
          <a
            href={resource.url}
            target="_blank"
            rel="noreferrer"
            className="mt-5 inline-flex max-w-full items-start gap-2 rounded-md text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ExternalLink aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span className="break-all">{resource.url}</span>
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
  const [searchParams] = useSearchParams();
  const type = searchParams.get("type") ?? "";
  const [state, setState] = useState<ResourcesState>({ kind: "loading" });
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
    <div className="space-y-10">
      <PageHero
        eyebrow="Learn together"
        title="Resources"
        description="Everything we use to practise, build and get interview-ready — collected in one place."
      />

      <ResourceTypeFilter value={type} />

      <section aria-labelledby="resources-heading" className="space-y-5">
        <SectionTitle id="resources-heading">{type ? `${type} resources` : "All resources"}</SectionTitle>
        {state.kind === "loading" ? <ResourcesLoadingView /> : null}
        {state.kind === "error" ? (
          <ResourcesErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
        ) : null}
        {state.kind === "ready" ? (
          state.resources.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground" role="status">
              {type ? `No ${type} resources have been added yet. Try another filter.` : "No resources have been added yet. Check back soon."}
            </p>
          ) : (
            <ResourceList resources={state.resources} />
          )
        ) : null}
      </section>
    </div>
  );
}
