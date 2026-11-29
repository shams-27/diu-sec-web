import { RESOURCE_TYPES } from "@diu-sec/contracts";
import { useEffect, useState, type FormEvent } from "react";
import { apiGet, apiPost } from "../../shared/api/client";
import { useSession } from "../../shared/auth/use-session";
import type { dto, SessionUser } from "../../shared/contracts";
import { ResourcesErrorView, ResourcesLoadingView, resourcesMessageFor } from "./ResourcesPage";

type AdminState =
  | { kind: "loading" }
  | { kind: "ready"; resources: dto.ResourceDto[] }
  | { kind: "error"; message: string };

const fieldClass = "mt-2 w-full border-2 border-foreground bg-background px-3 py-2 text-sm disabled:opacity-60";
const labelClass = "block font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground";
const buttonClass =
  "border-2 border-foreground bg-primary px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary disabled:opacity-50";

/** Presentation only: A-11 permissions are re-checked by the API on every read and write. */
export function canWriteResources(user: SessionUser | null): boolean {
  if (!user) return false;
  return user.role === "SUPER_ADMIN" || user.role === "GENERAL_SECRETARY" || user.role === "WING_LEAD";
}

function field(form: FormData, key: string): string {
  return String(form.get(key) ?? "").trim();
}

/** One non-empty tag per textarea line, matching the API's own preprocessing. */
export function resourceTagsFrom(value: string): string[] {
  return value
    .split("\n")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

/** A-11 editor: each non-empty textarea line becomes one tag; a hidden id selects an existing resource. */
export function AdminResourceForm({
  resource,
  canWrite = true,
  busy = false,
  onSubmit,
}: {
  resource?: dto.ResourceDto | null;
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
    <form onSubmit={onSubmit} className="space-y-4 border-2 border-foreground bg-card p-5" aria-label="Resource editor">
      <h2 className="font-heading text-2xl tracking-wide">{resource ? "Edit resource" : "Add resource"}</h2>
      <input type="hidden" name="id" value={resource?.id ?? ""} />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          Type
          <select name="type" defaultValue={resource?.type ?? "CP_SHEET"} className={fieldClass}>
            {RESOURCE_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Title
          <input name="title" required minLength={3} maxLength={150} defaultValue={resource?.title ?? ""} className={fieldClass} />
        </label>
      </div>
      <label className={labelClass}>
        URL
        <input name="url" type="url" required defaultValue={resource?.url ?? ""} className={fieldClass} />
      </label>
      <label className={labelClass}>
        Tags (one per line)
        <textarea name="tags" required rows={4} defaultValue={resource?.tags.join("\n") ?? ""} className={fieldClass} />
      </label>
      <button type="submit" disabled={busy} className={buttonClass}>
        {busy ? "Saving…" : resource ? "Save resource" : "Add resource"}
      </button>
    </form>
  );
}

export function AdminResourceEditButton({ resource, onEdit }: { resource: dto.ResourceDto; onEdit: () => void }) {
  return (
    <button
      type="button"
      onClick={onEdit}
      aria-label={`Edit ${resource.title}`}
      className="border-2 border-foreground bg-card px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide"
    >
      Edit
    </button>
  );
}

/** A-11: manage shared resources; the API enforces the role on every read and write. */
export function AdminResourcesPage() {
  const { state: session } = useSession();
  const canWrite = canWriteResources(session.kind === "ready" ? session.user : null);
  const [state, setState] = useState<AdminState>({ kind: "loading" });
  const [selected, setSelected] = useState<dto.ResourceDto | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    setActionError(null);
    apiGet<{ resources: dto.ResourceDto[] }>("/api/admin/resources")
      .then((data) => {
        if (active) setState({ kind: "ready", resources: data.resources });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: resourcesMessageFor(error, "Could not load resources") });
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
    const id = field(values, "id");
    setBusy(true);
    setActionError(null);
    try {
      await apiPost("/api/admin/resources", {
        ...(id ? { id } : {}),
        type: field(values, "type"),
        title: field(values, "title"),
        url: field(values, "url"),
        tags: resourceTagsFrom(field(values, "tags")),
      });
      setSelected(null);
      reload();
    } catch (error) {
      setActionError(resourcesMessageFor(error, "Could not save the resource"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-8">
      <header className="admin-banner border-2 border-foreground p-6 sm:p-8">
        <p className="eyebrow font-mono text-xs uppercase tracking-widest">A-11</p>
        <h1 className="section-title mt-2">Resources</h1>
        <p className="lead-text mt-3">Curate CP sheets, roadmaps, repositories and interview guides.</p>
      </header>

      {busy ? (
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground" role="status">Saving…</p>
      ) : null}
      {actionError ? (
        <p className="border-2 border-destructive bg-card p-4 font-semibold text-destructive" role="alert">{actionError}</p>
      ) : null}
      {state.kind === "loading" ? <ResourcesLoadingView /> : null}
      {state.kind === "error" ? <ResourcesErrorView message={state.message} onRetry={reload} /> : null}

      {state.kind === "ready" ? (
        <>
          <AdminResourceForm
            key={selected?.id ?? "new"}
            resource={selected}
            canWrite={canWrite}
            busy={busy}
            onSubmit={(event) => void save(event)}
          />

          <section className="space-y-3" aria-labelledby="admin-resources-title">
            <h2 id="admin-resources-title" className="font-heading text-2xl tracking-wide">
              All resources
            </h2>
            {state.resources.length === 0 ? (
              <p className="border-2 border-border bg-muted p-6" role="status">No resources yet.</p>
            ) : (
              <ul className="stagger-in space-y-3">
                {state.resources.map((resource) => (
                  <li key={resource.id} className="space-y-2 border-2 border-foreground bg-card p-4">
                    <div className="flex flex-wrap items-center gap-4">
                      <div className="min-w-48 flex-1">
                        <p className="font-semibold">{resource.title}</p>
                        <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
                          {resource.type} · {resource.tags.join(", ")}
                        </p>
                      </div>
                      {canWrite ? (
                        <AdminResourceEditButton resource={resource} onEdit={() => setSelected(resource)} />
                      ) : null}
                    </div>
                    <a href={resource.url} target="_blank" rel="noreferrer" className="link-underline text-primary">
                      Open resource
                    </a>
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
