import { Trophy } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { HOF_CATEGORIES } from "@diu-sec/contracts";
import { apiGet, apiPost } from "../../shared/api/client";
import { useSession } from "../../shared/auth/use-session";
import type { dto, SessionUser } from "../../shared/contracts";
import { fileToDataUrl } from "../magazine/AdminMagazinePage";
import { HallOfFameErrorView, HallOfFameLoadingView, hallOfFameMessageFor } from "./HallOfFamePage";

type AdminState =
  | { kind: "loading" }
  | { kind: "ready"; entries: dto.HallOfFameEntryDto[] }
  | { kind: "error"; message: string };

const inputClass =
  "mt-1 w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const buttonClass =
  "rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const primaryButtonClass =
  "w-fit rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Presentation only: A-09 permissions are re-checked by the API on every write. */
export function canWriteHallOfFame(user: SessionUser | null): boolean {
  if (!user) return false;
  return (
    user.role === "SUPER_ADMIN" ||
    user.role === "GENERAL_SECRETARY" ||
    user.role === "PUBLICATION_EDITOR"
  );
}

function field(form: FormData, key: string): string {
  return String(form.get(key) ?? "").trim();
}

/** A-09 editor: a new image becomes a data URL; an omitted one preserves the stored image. */
export function AdminHallOfFameForm({
  entry,
  canWrite = true,
  busy = false,
  onSubmit,
}: {
  entry?: dto.HallOfFameEntryDto | null;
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
      className={entry ? "mt-3 grid gap-2 sm:grid-cols-2" : "mt-4 grid gap-3 sm:grid-cols-2"}
      aria-label={`${entry ? "Edit" : "Add"} hall of fame entry`}
    >
      {entry ? <input type="hidden" name="id" value={entry.id} /> : null}
      <label className="text-xs font-medium">
        Category
        <select name="category" defaultValue={entry?.category ?? "ICPC"} disabled={busy} className={inputClass}>
          {HOF_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
        </select>
      </label>
      <label className="text-xs font-medium">
        Year
        <input
          name="year"
          type="number"
          min={2000}
          max={2100}
          required
          placeholder="2026"
          defaultValue={entry?.year ?? ""}
          disabled={busy}
          className={inputClass}
        />
      </label>
      <label className="text-xs font-medium">
        Title
        <input name="title" required minLength={3} maxLength={150} defaultValue={entry?.title ?? ""} disabled={busy} className={inputClass} />
      </label>
      <label className="text-xs font-medium">
        Person
        <input name="personName" required minLength={2} maxLength={100} defaultValue={entry?.personName ?? ""} disabled={busy} className={inputClass} />
      </label>
      <label className="text-xs font-medium sm:col-span-2">
        Description (optional)
        <textarea
          name="description"
          rows={2}
          maxLength={1000}
          defaultValue={entry?.description ?? ""}
          disabled={busy}
          className={inputClass}
        />
      </label>
      <label className="text-xs font-medium sm:col-span-2">
        Image URL (optional)
        <input
          name="imageUrl"
          placeholder="https://... or /uploads/photo.png"
          defaultValue={entry?.imageUrl ?? ""}
          disabled={busy}
          className={inputClass}
        />
      </label>
      <input name="image" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} />
      <label className="flex items-center gap-2 text-xs font-medium">
        <input name="verified" type="checkbox" defaultChecked={entry?.verified ?? false} disabled={busy} className="h-4 w-4 rounded border-border" />
        Verified
      </label>
      <button
        type="submit"
        disabled={busy}
        className={`${entry ? buttonClass : primaryButtonClass} sm:col-span-2`}
      >
        {busy ? "Saving…" : entry ? "Save entry" : "Add entry"}
      </button>
    </form>
  );
}

/** A-09: curate verified entries; the API enforces the role on every read and write. */
export function AdminHallOfFamePage() {
  const { state: session } = useSession();
  const canWrite = canWriteHallOfFame(session.kind === "ready" ? session.user : null);
  const [state, setState] = useState<AdminState>({ kind: "loading" });
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    setActionError(null);
    apiGet<{ entries: dto.HallOfFameEntryDto[] }>("/api/admin/hall-of-fame")
      .then((data) => {
        if (active) {
          const entries = [...data.entries].sort(
            (a, b) => b.year - a.year || a.title.localeCompare(b.title),
          );
          setState({ kind: "ready", entries });
        }
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: hallOfFameMessageFor(error, "Could not load the hall of fame") });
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
    const image = values.get("image");
    setBusy(true);
    setActionError(null);
    try {
      const body: Record<string, unknown> = {
        ...(values.get("id") ? { id: String(values.get("id")) } : {}),
        category: field(values, "category"),
        title: field(values, "title"),
        personName: field(values, "personName"),
        year: Number(values.get("year")),
        description: field(values, "description"),
        imageUrl: field(values, "imageUrl"),
        // Always send the checkbox state: omitting it would silently unpublish an entry.
        verified: values.has("verified"),
      };
      if (image instanceof File && image.size > 0) body.image = await fileToDataUrl(image);
      await apiPost("/api/admin/hall-of-fame", body);
      reload();
    } catch (error) {
      setActionError(hallOfFameMessageFor(error, "Could not save the entry"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">A-09</p>
        <h1 className="mt-2 font-heading text-4xl tracking-wide">Hall of fame curator</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Record contest finalists, hackathon champions, GSoC selections and notable alumni.
        </p>
      </div>

      {busy ? (
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground" role="status">Saving…</p>
      ) : null}
      {actionError ? (
        <p className="border-2 border-destructive bg-card p-4 font-semibold text-destructive" role="alert">{actionError}</p>
      ) : null}
      {state.kind === "loading" ? <HallOfFameLoadingView /> : null}
      {state.kind === "error" ? <HallOfFameErrorView message={state.message} onRetry={reload} /> : null}

      {state.kind === "ready" ? (
        <>
          <section className="rounded-2xl border border-border bg-card p-4 card-lift sm:p-5">
            <h2 className="font-heading text-2xl tracking-wide">Add an entry</h2>
            <AdminHallOfFameForm canWrite={canWrite} busy={busy} onSubmit={(event) => void save(event)} />
          </section>

          <section className="space-y-4">
            <h2 className="flex items-center gap-2 font-heading text-2xl tracking-wide">
              <Trophy aria-hidden className="h-5 w-5 text-primary" />
              Entries
            </h2>
            {state.entries.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                No hall of fame entries yet.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="bg-muted text-xs uppercase tracking-wide">
                    <tr>
                      <th scope="col" className="px-3 py-2">Year</th>
                      <th scope="col" className="px-3 py-2">Entry</th>
                      <th scope="col" className="px-3 py-2">Category</th>
                      <th scope="col" className="px-3 py-2">Status</th>
                      <th scope="col" className="px-3 py-2">Edit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {state.entries.map((entry) => (
                      <tr key={entry.id} className="border-t border-border align-top">
                        <td className="whitespace-nowrap px-3 py-2 tabular-nums text-muted-foreground">{entry.year}</td>
                        <td className="max-w-[320px] px-3 py-2">
                          <p className="font-medium">{entry.title}</p>
                          <p className="mt-1 text-xs text-muted-foreground">{entry.personName}</p>
                          {entry.imageUrl ? (
                            <a href={entry.imageUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                              Image
                            </a>
                          ) : null}
                        </td>
                        <td className="px-3 py-2"><span className="pill">{entry.category}</span></td>
                        <td className="px-3 py-2"><span className="pill">{entry.verified ? "Verified" : "Pending"}</span></td>
                        <td className="min-w-[300px] px-3 py-2">
                          <details>
                            <summary className="cursor-pointer text-xs font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                              Edit entry
                            </summary>
                            <AdminHallOfFameForm
                              entry={entry}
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
