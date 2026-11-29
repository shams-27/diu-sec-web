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

const fieldClass = "mt-2 w-full border-2 border-foreground bg-background px-3 py-2 text-sm disabled:opacity-60";
const labelClass = "block font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground";
const buttonClass =
  "border-2 border-foreground bg-primary px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary disabled:opacity-50";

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
    <form onSubmit={onSubmit} className="space-y-4 border-2 border-foreground bg-card p-5" aria-label="Hall of fame entry editor">
      <h2 className="font-heading text-2xl tracking-wide">{entry ? "Edit entry" : "Add entry"}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          Category
          <select name="category" defaultValue={entry?.category ?? "ICPC"} className={fieldClass}>
            {HOF_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Year
          <input name="year" type="number" required min={2000} max={2100} defaultValue={entry?.year ?? ""} className={fieldClass} />
        </label>
      </div>
      <label className={labelClass}>
        Title
        <input name="title" required minLength={3} maxLength={150} defaultValue={entry?.title ?? ""} className={fieldClass} />
      </label>
      <label className={labelClass}>
        Person
        <input name="personName" required minLength={2} maxLength={100} defaultValue={entry?.personName ?? ""} className={fieldClass} />
      </label>
      <label className={labelClass}>
        Description (optional)
        <textarea
          name="description"
          rows={3}
          maxLength={1000}
          defaultValue={entry?.description ?? ""}
          className={fieldClass}
        />
      </label>
      <label className={labelClass}>
        Image (optional)
        <input name="image" type="file" accept="image/jpeg,image/png,image/webp" className="mt-2 w-full text-sm" />
      </label>
      <input name="imageUrl" type="hidden" defaultValue={entry?.imageUrl ?? ""} />
      <label className="flex items-center gap-3 font-mono text-xs font-semibold uppercase tracking-wide">
        <input name="verified" type="checkbox" defaultChecked={entry?.verified ?? false} className="h-4 w-4" />
        Verified
      </label>
      <button type="submit" disabled={busy} className={buttonClass}>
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
  const [selected, setSelected] = useState<dto.HallOfFameEntryDto | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    setActionError(null);
    apiGet<{ entries: dto.HallOfFameEntryDto[] }>("/api/admin/hall-of-fame")
      .then((data) => {
        if (active) setState({ kind: "ready", entries: data.entries });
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
        ...(selected?.id ? { id: selected.id } : {}),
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
      setSelected(null);
      reload();
    } catch (error) {
      setActionError(hallOfFameMessageFor(error, "Could not save the entry"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-8">
      <header className="admin-banner border-2 border-foreground p-6 sm:p-8">
        <p className="eyebrow font-mono text-xs uppercase tracking-widest">A-09</p>
        <h1 className="section-title mt-2">Hall of fame</h1>
        <p className="lead-text mt-3">Add, verify and edit celebrated SEC members.</p>
      </header>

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
          <AdminHallOfFameForm
            key={selected?.id ?? "new"}
            entry={selected}
            canWrite={canWrite}
            busy={busy}
            onSubmit={(event) => void save(event)}
          />

          <section className="space-y-3" aria-labelledby="admin-hall-of-fame-title">
            <h2 id="admin-hall-of-fame-title" className="font-heading text-2xl tracking-wide">
              All entries
            </h2>
            {state.entries.length === 0 ? (
              <p className="border-2 border-border bg-muted p-6" role="status">No hall of fame entries yet.</p>
            ) : (
              <ul className="stagger-in space-y-3">
                {state.entries.map((entry) => (
                  <li key={entry.id} className="flex flex-wrap items-center gap-4 border-2 border-foreground bg-card p-4">
                    <div className="min-w-48 flex-1">
                      <p className="font-semibold">{entry.personName} — {entry.title}</p>
                      <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
                        {entry.category} · {entry.year} · {entry.verified ? "Verified" : "Unverified"}
                      </p>
                    </div>
                    {canWrite ? (
                      <button
                        type="button"
                        onClick={() => setSelected(entry)}
                        className="border-2 border-foreground bg-card px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide"
                      >
                        Edit
                      </button>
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
