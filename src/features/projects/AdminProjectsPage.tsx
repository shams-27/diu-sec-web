import { useEffect, useState, type FormEvent } from "react";
import { apiGet, apiPost } from "../../shared/api/client";
import { useSession } from "../../shared/auth/use-session";
import type { dto, SessionUser } from "../../shared/contracts";
import { ProjectsErrorView, ProjectsLoadingView, projectsMessageFor } from "./ProjectsPage";

type AdminState =
  | { kind: "loading" }
  | { kind: "ready"; projects: dto.ProjectDto[] }
  | { kind: "error"; message: string };

const fieldClass = "mt-2 w-full border-2 border-foreground bg-background px-3 py-2 text-sm disabled:opacity-60";
const labelClass = "block font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground";
const buttonClass =
  "border-2 border-foreground bg-primary px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary disabled:opacity-50";

/** Presentation only: A-08 permissions are re-checked by the API on every write. */
export function canWriteProjects(user: SessionUser | null): boolean {
  if (!user) return false;
  return (
    user.role === "SUPER_ADMIN" ||
    user.role === "GENERAL_SECRETARY" ||
    user.role === "WING_LEAD" ||
    user.role === "PUBLICATION_EDITOR"
  );
}

function field(form: FormData, key: string): string {
  return String(form.get(key) ?? "").trim();
}

/** A-08 editor: list fields are newline-separated and parsed by the shared schema. */
export function AdminProjectForm({
  project,
  canWrite = true,
  busy = false,
  onSubmit,
}: {
  project?: dto.ProjectDto | null;
  canWrite?: boolean;
  busy?: boolean;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
}) {
  if (!canWrite) {
    return (
      <p className="border-2 border-border bg-muted p-4 font-mono text-xs uppercase tracking-wide" role="status">
        Read only
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 border-2 border-foreground bg-card p-5" aria-label="Project editor">
      <h2 className="font-heading text-2xl tracking-wide">{project ? "Edit project" : "Add project"}</h2>
      <label className={labelClass}>
        Title
        <input name="title" required minLength={3} maxLength={150} defaultValue={project?.title ?? ""} className={fieldClass} />
      </label>
      <label className={labelClass}>
        Description
        <textarea
          name="description"
          required
          minLength={10}
          maxLength={3000}
          rows={3}
          defaultValue={project?.description ?? ""}
          className={fieldClass}
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          GitHub URL
          <input name="githubUrl" required defaultValue={project?.githubUrl ?? ""} className={fieldClass} />
        </label>
        <label className={labelClass}>
          Demo URL (optional)
          <input name="demoUrl" defaultValue={project?.demoUrl ?? ""} className={fieldClass} />
        </label>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className={labelClass}>
          Tech stack (one per line)
          <textarea name="techStack" required rows={3} defaultValue={project?.techStack.join("\n") ?? ""} className={fieldClass} />
        </label>
        <label className={labelClass}>
          Contributors (one per line)
          <textarea name="contributors" required rows={3} defaultValue={project?.contributors.join("\n") ?? ""} className={fieldClass} />
        </label>
        <label className={labelClass}>
          Tags (one per line)
          <textarea name="tags" required rows={3} defaultValue={project?.tags.join("\n") ?? ""} className={fieldClass} />
        </label>
      </div>
      <label className={labelClass}>
        Status
        <select name="status" defaultValue={project?.status ?? "SUBMITTED"} className={fieldClass}>
          <option value="SUBMITTED">Submitted</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </label>
      <label className="flex items-center gap-3 font-mono text-xs font-semibold uppercase tracking-wide">
        <input name="featured" type="checkbox" defaultChecked={project?.featured ?? false} className="h-4 w-4" />
        Featured project
      </label>
      <button type="submit" disabled={busy} className={buttonClass}>
        {busy ? "Saving…" : project ? "Save project" : "Add project"}
      </button>
    </form>
  );
}

/** One form per row keeps the featured flag scoped to the project being reviewed. */
export function AdminProjectReviewForm({
  project,
  canWrite = true,
  busy = false,
  onSubmit,
}: {
  project: dto.ProjectDto;
  canWrite?: boolean;
  busy?: boolean;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
}) {
  if (!canWrite) {
    return (
      <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground" role="status">
        Read only
      </p>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      aria-label={`Review ${project.title}`}
      className="flex flex-wrap items-center gap-3"
    >
      <label className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wide">
        <input name="featured" type="checkbox" defaultChecked={project.featured} className="h-4 w-4" />
        Featured
      </label>
      <button
        type="submit"
        name="decision"
        value="APPROVE"
        disabled={busy}
        className="border-2 border-foreground bg-primary px-3 py-2 font-mono text-xs font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary disabled:opacity-50"
      >
        Approve
      </button>
      <button
        type="submit"
        name="decision"
        value="REJECT"
        disabled={busy}
        className="border-2 border-foreground bg-card px-3 py-2 font-mono text-xs font-semibold uppercase tracking-wide text-destructive hover:bg-destructive hover:text-destructive-foreground disabled:opacity-50"
      >
        Reject
      </button>
    </form>
  );
}

/** A-08: moderate submitted projects, edit approved ones and review new submissions. */
export function AdminProjectsPage() {
  const { state: session } = useSession();
  const canWrite = canWriteProjects(session.kind === "ready" ? session.user : null);
  const [state, setState] = useState<AdminState>({ kind: "loading" });
  const [selected, setSelected] = useState<dto.ProjectDto | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    setActionError(null);
    apiGet<{ projects: dto.ProjectDto[] }>("/api/admin/projects")
      .then((data) => {
        if (active) setState({ kind: "ready", projects: data.projects });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: projectsMessageFor(error, "Could not load projects") });
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  function reload() {
    setAttempt((value) => value + 1);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite || busy) return;
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setActionError(null);
    try {
      await apiPost("/api/admin/projects", {
        ...(selected?.id ? { id: selected.id } : {}),
        title: field(values, "title"),
        description: field(values, "description"),
        githubUrl: field(values, "githubUrl"),
        demoUrl: field(values, "demoUrl"),
        techStack: field(values, "techStack"),
        contributors: field(values, "contributors"),
        tags: field(values, "tags"),
        status: field(values, "status"),
        featured: values.has("featured"),
      });
      setSelected(null);
      reload();
    } catch (error) {
      setActionError(projectsMessageFor(error, "Could not save the project"));
    } finally {
      setBusy(false);
    }
  }

  async function review(event: FormEvent<HTMLFormElement>, project: dto.ProjectDto) {
    event.preventDefault();
    if (!canWrite || busy) return;
    const values = new FormData(event.currentTarget);
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const decision = submitter?.getAttribute("value") ?? field(values, "decision");
    if (decision !== "APPROVE" && decision !== "REJECT") return;
    setBusy(true);
    setActionError(null);
    try {
      await apiPost(`/api/admin/projects/${encodeURIComponent(project.id)}/review`, {
        decision,
        featured: values.has("featured"),
      });
      reload();
    } catch (error) {
      setActionError(projectsMessageFor(error, "Could not review the project"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-8">
      <header className="admin-banner border-2 border-foreground p-6 sm:p-8">
        <p className="eyebrow font-mono text-xs uppercase tracking-widest">A-08</p>
        <h1 className="section-title mt-2">Projects</h1>
        <p className="lead-text mt-3">Review submissions, verify GitHub links and feature the best work.</p>
      </header>

      {busy ? (
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground" role="status">Saving…</p>
      ) : null}
      {actionError ? (
        <p className="border-2 border-destructive bg-card p-4 font-semibold text-destructive" role="alert">{actionError}</p>
      ) : null}
      {state.kind === "loading" ? <ProjectsLoadingView /> : null}
      {state.kind === "error" ? <ProjectsErrorView message={state.message} onRetry={reload} /> : null}

      {state.kind === "ready" ? (
        <>
          <AdminProjectForm
            key={selected?.id ?? "new"}
            project={selected}
            canWrite={canWrite}
            busy={busy}
            onSubmit={(event) => void save(event)}
          />

          <section className="space-y-3" aria-labelledby="admin-projects-title">
            <h2 id="admin-projects-title" className="font-heading text-2xl tracking-wide">
              All projects
            </h2>
            {state.projects.length === 0 ? (
              <p className="border-2 border-border bg-muted p-6" role="status">No projects have been submitted yet.</p>
            ) : (
              <ul className="stagger-in space-y-3">
                {state.projects.map((project) => (
                  <li key={project.id} className="space-y-3 border-2 border-foreground bg-card p-4">
                    <div className="flex flex-wrap items-center gap-4">
                      <div className="min-w-48 flex-1">
                        <p className="font-semibold">{project.title}</p>
                        <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
                          {project.status} · {project.createdAt.slice(0, 10)}
                          {project.featured ? " · Featured" : ""}
                        </p>
                      </div>
                      {canWrite ? (
                        <button
                          type="button"
                          onClick={() => setSelected(project)}
                          className="border-2 border-foreground bg-card px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide"
                        >
                          Edit
                        </button>
                      ) : null}
                    </div>
                    {project.status === "SUBMITTED" ? (
                      <AdminProjectReviewForm
                        project={project}
                        canWrite={canWrite}
                        busy={busy}
                        onSubmit={(event) => void review(event, project)}
                      />
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      ) : null}
    </section>
  );
}
