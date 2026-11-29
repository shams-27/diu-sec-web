import { useEffect, useState, type FormEvent } from "react";
import { apiGet, ApiError } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";

type ProjectsState =
  | { kind: "loading" }
  | { kind: "ready"; projects: dto.ProjectDto[] }
  | { kind: "error"; message: string };

export function projectsMessageFor(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : fallback;
}

/** One optional tag is the whole public filter; the API matches tags and tech stack. */
export function projectsUrl(tag: string): string {
  const trimmed = tag.trim();
  return trimmed ? `/api/projects?tag=${encodeURIComponent(trimmed)}` : "/api/projects";
}

export function ProjectTagFilter({
  tag,
  onSubmit,
}: {
  tag: string;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3" aria-label="Filter projects by tag">
      <label className="block font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Tag
        <input
          name="tag"
          maxLength={50}
          defaultValue={tag}
          placeholder="e.g. React"
          className="mt-2 w-full border-2 border-foreground bg-background px-3 py-2 text-sm sm:w-64"
        />
      </label>
      <button
        type="submit"
        className="border-2 border-foreground bg-primary px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary"
      >
        Filter
      </button>
    </form>
  );
}

export function ProjectList({ projects }: { projects: readonly dto.ProjectDto[] }) {
  if (projects.length === 0) {
    return (
      <p className="border-2 border-border bg-muted p-6" role="status">
        No approved projects have been published yet.
      </p>
    );
  }

  return (
    <ul className="stagger-in grid gap-5 md:grid-cols-2">
      {projects.map((project) => (
        <li key={project.id} className="card-lift space-y-3 border-2 border-foreground bg-card p-5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="pill">{project.status}</span>
            {project.featured ? <span className="pill">Featured</span> : null}
          </div>
          <h2 className="font-heading text-2xl tracking-wide">{project.title}</h2>
          <p className="text-sm text-muted-foreground">{project.description}</p>
          {project.techStack.length > 0 ? (
            <p className="font-mono text-xs uppercase tracking-wide">{project.techStack.join(" · ")}</p>
          ) : null}
          <ul className="list-disc pl-5 text-sm" aria-label={`Contributors to ${project.title}`}>
            {project.contributors.map((contributor) => (
              <li key={contributor}>{contributor}</li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-4 font-mono text-xs font-semibold uppercase tracking-wide">
            <a href={project.githubUrl} target="_blank" rel="noopener noreferrer" className="link-underline text-primary">
              GitHub
            </a>
            {project.demoUrl ? (
              <a href={project.demoUrl} target="_blank" rel="noopener noreferrer" className="link-underline text-primary">
                Live demo
              </a>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ProjectsLoadingView() {
  return (
    <div className="space-y-3" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading projects…</span>
      {[0, 1, 2].map((key) => (
        <div key={key} className="h-24 animate-pulse border-2 border-border bg-muted motion-reduce:animate-none" />
      ))}
    </div>
  );
}

export function ProjectsErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="border-2 border-destructive bg-card p-6" role="alert">
      <p className="font-semibold text-destructive">Could not load the projects: {message}</p>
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

/** Module 08: the API returns approved projects, featured first, filtered by one tag. */
export function ProjectsPage() {
  const [state, setState] = useState<ProjectsState>({ kind: "loading" });
  const [tag, setTag] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    apiGet<{ projects: dto.ProjectDto[] }>(projectsUrl(tag))
      .then((data) => {
        if (active) setState({ kind: "ready", projects: data.projects });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: projectsMessageFor(error, "Could not load projects") });
      });
    return () => {
      active = false;
    };
  }, [tag, attempt]);

  function applyFilter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setTag(String(values.get("tag") ?? "").trim());
  }

  return (
    <section className="space-y-8">
      <header className="hero-surface border-2 border-foreground p-6 sm:p-10">
        <p className="eyebrow font-mono text-xs uppercase tracking-widest">08 · Projects</p>
        <h1 className="page-title mt-2">Built by SEC members</h1>
        <p className="lead-text mt-4">Explore approved club projects, their contributors and live demos.</p>
      </header>

      <ProjectTagFilter tag={tag} onSubmit={applyFilter} />
      {state.kind === "loading" ? <ProjectsLoadingView /> : null}
      {state.kind === "error" ? (
        <ProjectsErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
      ) : null}
      {state.kind === "ready" ? <ProjectList projects={state.projects} /> : null}
    </section>
  );
}
