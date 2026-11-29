import { RESOURCE_TYPES } from "@diu-sec/contracts";
import { Link2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { apiGet, apiPost } from "../../shared/api/client";
import { useSession } from "../../shared/auth/use-session";
import type { dto, SessionUser } from "../../shared/contracts";
import { ResourcesErrorView, ResourcesLoadingView, resourcesMessageFor } from "./ResourcesPage";

type AdminState =
  | { kind: "loading" }
  | { kind: "ready"; resources: dto.ResourceDto[] }
  | { kind: "error"; message: string };

const inputClass =
  "mt-1 w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const buttonClass =
  "rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const primaryButtonClass =
  "w-fit rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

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
    <form
      onSubmit={onSubmit}
      className={resource ? "mt-3 grid gap-2 sm:grid-cols-2" : "mt-4 grid gap-3 sm:grid-cols-2"}
      aria-label={`${resource ? "Edit" : "Add"} resource`}
    >
      <input type="hidden" name="id" value={resource?.id ?? ""} />
      <label className="text-xs font-medium">
        Type
        <select
          name="type"
          defaultValue={resource?.type ?? "CP_SHEET"}
          disabled={busy}
          className={inputClass}
        >
          {RESOURCE_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </label>
      <label className="text-xs font-medium">
        Title
        <input
          name="title"
          required
          minLength={3}
          maxLength={150}
          defaultValue={resource?.title ?? ""}
          disabled={busy}
          className={inputClass}
        />
      </label>
      <label className="text-xs font-medium sm:col-span-2">
        URL
        <input
          name="url"
          type="url"
          required
          placeholder="https://..."
          defaultValue={resource?.url ?? ""}
          disabled={busy}
          className={inputClass}
        />
      </label>
      <label className="text-xs font-medium sm:col-span-2">
        Tags (one per line)
        <textarea
          name="tags"
          required
          rows={3}
          placeholder={"cp\nbeginner"}
          defaultValue={resource?.tags.join("\n") ?? ""}
          disabled={busy}
          className={inputClass}
        />
      </label>
      <button
        type="submit"
        disabled={busy}
        className={`${resource ? buttonClass : primaryButtonClass} sm:col-span-2`}
      >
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
      className="rounded-md bg-primary px-3 py-1 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    setActionError(null);
    apiGet<{ resources: dto.ResourceDto[] }>("/api/admin/resources")
      .then((data) => {
        if (active) {
          const resources = [...data.resources].sort(
            (a, b) =>
              RESOURCE_TYPES.indexOf(a.type) - RESOURCE_TYPES.indexOf(b.type) ||
              a.title.localeCompare(b.title),
          );
          setState({ kind: "ready", resources });
        }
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
      reload();
    } catch (error) {
      setActionError(resourcesMessageFor(error, "Could not save the resource"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">A-11</p>
        <h1 className="mt-2 font-heading text-4xl tracking-wide">Resources</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Curate CP sheets, roadmaps, GitHub repos and interview guides for members.
        </p>
      </div>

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
          <section className="rounded-2xl border border-border bg-card p-4 card-lift sm:p-5">
            <h2 className="font-heading text-2xl tracking-wide">Add a resource</h2>
            <AdminResourceForm canWrite={canWrite} busy={busy} onSubmit={(event) => void save(event)} />
          </section>

          <section className="space-y-4">
            <h2 className="flex items-center gap-2 font-heading text-2xl tracking-wide">
              <Link2 aria-hidden className="h-5 w-5 text-primary" />
              Published resources
            </h2>
            {state.resources.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                No resources yet. Add the first one above.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="bg-muted text-xs uppercase tracking-wide">
                    <tr>
                      <th scope="col" className="px-3 py-2">Resource</th>
                      <th scope="col" className="px-3 py-2">Type</th>
                      <th scope="col" className="px-3 py-2">Tags</th>
                      <th scope="col" className="px-3 py-2">Edit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {state.resources.map((resource) => (
                      <tr key={resource.id} className="border-t border-border align-top">
                        <td className="max-w-[300px] px-3 py-2">
                          <p className="font-medium">{resource.title}</p>
                          <a
                            href={resource.url}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1 inline-block break-all text-xs font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            Open link
                          </a>
                        </td>
                        <td className="px-3 py-2"><span className="pill">{resource.type}</span></td>
                        <td className="px-3 py-2">
                          <div className="flex flex-wrap gap-1">
                            {resource.tags.map((tag) => <span key={tag} className="pill">{tag}</span>)}
                          </div>
                        </td>
                        <td className="min-w-[300px] px-3 py-2">
                          <details>
                            <summary className="cursor-pointer text-xs font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                              Edit resource
                            </summary>
                            <AdminResourceForm
                              resource={resource}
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
