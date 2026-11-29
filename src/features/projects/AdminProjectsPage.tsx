import { Code2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { apiGet, apiPost } from "../../shared/api/client";
import { useSession } from "../../shared/auth/use-session";
import type { dto, SessionUser } from "../../shared/contracts";
import { ProjectsErrorView, ProjectsLoadingView, projectsMessageFor } from "./ProjectsPage";

type AdminState =
  | { kind: "loading" }
  | { kind: "ready"; projects: dto.ProjectDto[] }
  | { kind: "error"; message: string };

const inputClass =
  "mt-1 w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const buttonClass =
  "rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const primaryButtonClass =
  "w-fit rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const statusPill = (status: string) =>
  `pill ${status === "APPROVED" ? "text-primary" : status === "REJECTED" ? "border-destructive/40 text-destructive" : ""}`;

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

  if (project) {
    return (
      <form onSubmit={onSubmit} className="mt-3 grid gap-2 sm:grid-cols-2" aria-label={`Edit ${project.title}`}>
        <input type="hidden" name="id" value={project.id} />
        <label className="text-xs font-medium">
          Title
          <input name="title" defaultValue={project.title} required disabled={busy} className={inputClass} />
        </label>
        <label className="text-xs font-medium">
          GitHub URL
          <input name="githubUrl" type="url" defaultValue={project.githubUrl} required disabled={busy} className={inputClass} />
        </label>
        <label className="text-xs font-medium sm:col-span-2">
          Description
          <textarea name="description" defaultValue={project.description} rows={2} required disabled={busy} className={inputClass} />
        </label>
        <label className="text-xs font-medium">
          Demo URL
          <input name="demoUrl" type="url" defaultValue={project.demoUrl ?? ""} disabled={busy} className={inputClass} />
        </label>
        <label className="text-xs font-medium">
          Status
          <select name="status" defaultValue={project.status} disabled={busy} className={inputClass}>
            <option value="SUBMITTED">Submitted</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </label>
        <label className="text-xs font-medium">
          Tech stack
          <textarea name="techStack" defaultValue={project.techStack.join("\n")} rows={3} required disabled={busy} className={inputClass} />
        </label>
        <label className="text-xs font-medium">
          Contributors
          <textarea name="contributors" defaultValue={project.contributors.join("\n")} rows={3} required disabled={busy} className={inputClass} />
        </label>
        <label className="text-xs font-medium">
          Tags
          <textarea name="tags" defaultValue={project.tags.join("\n")} rows={3} required disabled={busy} className={inputClass} />
        </label>
        <label className="flex items-center gap-2 text-xs font-medium">
          <input name="featured" type="checkbox" defaultChecked={project.featured} disabled={busy} className="h-4 w-4 rounded border-border" />
          Featured
        </label>
        <button type="submit" disabled={busy} className={`${buttonClass} sm:col-span-2`}>Save project</button>
      </form>
    );
  }

  return (
    <form onSubmit={onSubmit} className="mt-4 grid gap-3 sm:grid-cols-2" aria-label="New project">
      <label className="text-xs font-medium">
        Title
        <input name="title" required minLength={3} maxLength={150} disabled={busy} className={inputClass} />
      </label>
      <label className="text-xs font-medium">
        GitHub URL
        <input name="githubUrl" type="url" required placeholder="https://github.com/owner/repo" disabled={busy} className={inputClass} />
      </label>
      <label className="text-xs font-medium sm:col-span-2">
        Description
        <textarea name="description" required minLength={10} maxLength={3000} rows={2} disabled={busy} className={inputClass} />
      </label>
      <label className="text-xs font-medium">
        Demo URL (optional)
        <input name="demoUrl" type="url" disabled={busy} className={inputClass} />
      </label>
      <label className="text-xs font-medium">
        Status
        <select name="status" defaultValue="SUBMITTED" disabled={busy} className={inputClass}>
          <option value="SUBMITTED">Submitted</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </label>
      <label className="text-xs font-medium">
        Tech stack (one per line)
        <textarea name="techStack" required rows={3} placeholder={"TypeScript\nPrisma"} disabled={busy} className={inputClass} />
      </label>
      <label className="text-xs font-medium">
        Contributors (one per line)
        <textarea name="contributors" required rows={3} placeholder="Jane Doe" disabled={busy} className={inputClass} />
      </label>
      <label className="text-xs font-medium">
        Tags (one per line)
        <textarea name="tags" required rows={3} placeholder={"web\nopen-source"} disabled={busy} className={inputClass} />
      </label>
      <label className="flex items-center gap-2 text-xs font-medium">
        <input name="featured" type="checkbox" disabled={busy} className="h-4 w-4 rounded border-border" />
        Featured project
      </label>
      <button type="submit" disabled={busy} className={`${primaryButtonClass} sm:col-span-2`}>Add project</button>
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
    <form onSubmit={onSubmit} aria-label={`Review ${project.title}`} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={project.id} />
      <label className="flex items-center gap-1 text-xs font-medium">
        <input name="featured" type="checkbox" defaultChecked={project.featured} disabled={busy} className="h-4 w-4 rounded border-border" />
        Featured
      </label>
      <button type="submit" name="decision" value="APPROVE" disabled={busy} className={buttonClass}>Approve</button>
      <button type="submit" name="decision" value="REJECT" disabled={busy} className={buttonClass}>Reject</button>
    </form>
  );
}

/** A-08: moderate submitted projects, edit approved ones and review new submissions. */
export function AdminProjectsPage() {
  const { state: session } = useSession();
  const canWrite = canWriteProjects(session.kind === "ready" ? session.user : null);
  const [state, setState] = useState<AdminState>({ kind: "loading" });
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    setActionError(null);
    apiGet<{ projects: dto.ProjectDto[] }>("/api/admin/projects")
      .then((data) => {
        if (active) {
          const projects = [...data.projects].sort(
            (a, b) => Number(b.featured) - Number(a.featured) || b.createdAt.localeCompare(a.createdAt),
          );
          setState({ kind: "ready", projects });
        }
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
        ...(values.get("id") ? { id: String(values.get("id")) } : {}),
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
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">A-08</p>
        <h1 className="mt-2 font-heading text-4xl tracking-wide">Project moderation</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Review club projects, verify GitHub links and feature the best work.
        </p>
      </div>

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
          <section className="rounded-2xl border border-border bg-card p-4 card-lift sm:p-5">
            <h2 className="font-heading text-2xl tracking-wide">Add a project</h2>
            <AdminProjectForm canWrite={canWrite} busy={busy} onSubmit={(event) => void save(event)} />
          </section>

          <section className="space-y-4">
            <h2 className="flex items-center gap-2 font-heading text-2xl tracking-wide">
              <Code2 aria-hidden className="h-5 w-5 text-primary" />
              Submitted projects
            </h2>
            {state.projects.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                No projects submitted yet.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full min-w-[860px] text-left text-sm">
                  <thead className="bg-muted text-xs uppercase tracking-wide">
                    <tr>
                      <th scope="col" className="px-3 py-2">Project</th>
                      <th scope="col" className="px-3 py-2">Tech stack</th>
                      <th scope="col" className="px-3 py-2">Status</th>
                      <th scope="col" className="px-3 py-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {state.projects.map((project) => (
                      <tr key={project.id} className="border-t border-border align-top">
                        <td className="max-w-[300px] px-3 py-2">
                          <p className="font-medium">{project.title}</p>
                          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{project.description}</p>
                          <div className="mt-2 flex flex-wrap gap-3 text-xs font-semibold text-primary">
                            <a href={project.githubUrl} target="_blank" rel="noreferrer" className="underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">GitHub</a>
                            {project.demoUrl ? (
                              <a href={project.demoUrl} target="_blank" rel="noreferrer" className="underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Live demo</a>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex flex-wrap gap-1">
                            {project.techStack.slice(0, 4).map((tech) => <span key={tech} className="pill">{tech}</span>)}
                            {project.techStack.length > 4 ? <span className="pill">+{project.techStack.length - 4}</span> : null}
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <span className={statusPill(project.status)}>{project.status}</span>
                          {project.featured ? <span className="pill ml-2">Featured</span> : null}
                        </td>
                        <td className="min-w-[300px] px-3 py-2">
                          <AdminProjectReviewForm
                            project={project}
                            canWrite={canWrite}
                            busy={busy}
                            onSubmit={(event) => void review(event, project)}
                          />
                          <details className="mt-2">
                            <summary className="cursor-pointer text-xs font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                              Edit details
                            </summary>
                            <AdminProjectForm
                              project={project}
                              canWrite={canWrite}
                              busy={busy}
                              onSubmit={(event) => void save(event)}
                            />
                          </details>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
