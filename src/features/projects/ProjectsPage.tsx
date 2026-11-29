import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ExternalLink, GitBranch } from "lucide-react";
import { apiGet, ApiError } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";
import { PageHero } from "../../shared/ui/PageHero";
import { SectionTitle } from "../../shared/ui/SectionTitle";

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

const chipClass = (active: boolean) =>
  `rounded-full border px-4 py-2 text-sm font-medium transition-colors duration-200 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
    active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted"
  }`;

export function ProjectTagFilter({ tags, tag }: { tags: readonly string[]; tag: string }) {
  return (
    <nav aria-label="Project tags" className="flex flex-wrap gap-2">
      <a href="/projects" aria-current={tag === "" ? "page" : undefined} className={chipClass(tag === "")}>
        All
      </a>
      {tags.map((value) => (
        <a
          key={value}
          href={`/projects?tag=${encodeURIComponent(value)}`}
          aria-current={tag === value ? "page" : undefined}
          className={chipClass(tag === value)}
        >
          {value}
        </a>
      ))}
    </nav>
  );
}

export function ProjectList({ projects }: { projects: readonly dto.ProjectDto[] }) {
  if (projects.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground" role="status">
        No approved projects have been published yet. Check back soon.
      </p>
    );
  }

  return (
    <ul className="stagger-in grid gap-5 md:grid-cols-2">
      {projects.map((project) => (
        <li key={project.id} className="card-lift rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex flex-wrap gap-2">
            {project.featured ? <span className="pill border-primary/40 text-primary">Featured</span> : null}
            {project.tags.map((value) => (
              <span key={value} className="pill">{value}</span>
            ))}
          </div>
          <h3 className="mt-4 font-heading text-2xl leading-tight tracking-wide">{project.title}</h3>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{project.description}</p>
          <div className="mt-4 space-y-2">
            {project.techStack.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {project.techStack.map((tech) => (
                  <span key={tech} className="pill">{tech}</span>
                ))}
              </div>
            ) : null}
            {project.contributors.length > 0 ? (
              <p className="text-xs text-muted-foreground">By {project.contributors.join(", ")}</p>
            ) : null}
          </div>
          <div className="mt-5 flex flex-wrap gap-4">
            <a
              href={project.githubUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-md text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <GitBranch aria-hidden="true" className="size-4" />
              Source code
            </a>
            {project.demoUrl ? (
              <a
                href={project.demoUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-md text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ExternalLink aria-hidden="true" className="size-4" />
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
  const [searchParams] = useSearchParams();
  const tag = searchParams.get("tag") ?? "";
  const [state, setState] = useState<ProjectsState>({ kind: "loading" });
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

  const allProjects = state.kind === "ready" ? state.projects : [];
  const tags = [...new Set(allProjects.flatMap((project) => [...project.tags, ...project.techStack]))].sort();
  const visible = tag ? allProjects.filter((project) => project.tags.includes(tag) || project.techStack.includes(tag)) : allProjects;

  return (
    <div className="space-y-10">
      <PageHero
        eyebrow="Built by SEC"
        title="Projects"
        description="Tools, apps and experiments from the club — browse by tag or technology and explore the code."
      />

      <ProjectTagFilter tags={tags} tag={tag} />

      <section aria-labelledby="projects-heading" className="space-y-5">
        <SectionTitle id="projects-heading">{tag ? `Projects tagged ${tag}` : "Featured and recent projects"}</SectionTitle>
        {state.kind === "loading" ? <ProjectsLoadingView /> : null}
        {state.kind === "error" ? (
          <ProjectsErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
        ) : null}
        {state.kind === "ready" ? (
          visible.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground" role="status">
              {allProjects.length === 0
                ? "No approved projects have been published yet. Check back soon."
                : `No approved projects match ${tag}. Try another filter.`}
            </p>
          ) : (
            <ProjectList projects={visible} />
          )
        ) : null}
      </section>
    </div>
  );
}
