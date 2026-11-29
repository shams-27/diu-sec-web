import { NOTICE_CATEGORIES } from "@diu-sec/contracts";
import { useEffect, useState, type FormEvent } from "react";
import { apiGet, apiPost } from "../../shared/api/client";
import { useSession } from "../../shared/auth/use-session";
import type { dto, SessionUser } from "../../shared/contracts";
import { NoticesErrorView, NoticesLoadingView, noticesMessageFor } from "./NoticesPage";

type AdminState =
  | { kind: "loading" }
  | { kind: "ready"; notices: dto.NoticeDto[] }
  | { kind: "error"; message: string };

const fieldClass = "mt-2 w-full border-2 border-foreground bg-background px-3 py-2 text-sm disabled:opacity-60";
const labelClass = "block font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground";
const buttonClass =
  "border-2 border-foreground bg-primary px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary disabled:opacity-50";

/** Presentation only: A-10 permissions are re-checked by the API on every write. */
export function canWriteNotices(user: SessionUser | null): boolean {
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

/** A-10 editor: datetimes are UTC; an empty expiry preserves the stored value. */
export function AdminNoticeForm({
  notice,
  canWrite = true,
  busy = false,
  onSubmit,
}: {
  notice?: dto.NoticeDto | null;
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
    <form onSubmit={onSubmit} className="space-y-4 border-2 border-foreground bg-card p-5" aria-label="Notice editor">
      <h2 className="font-heading text-2xl tracking-wide">{notice ? "Edit notice" : "Add notice"}</h2>
      <label className={labelClass}>
        Title
        <input name="title" required minLength={3} maxLength={150} defaultValue={notice?.title ?? ""} className={fieldClass} />
      </label>
      <label className={labelClass}>
        Body
        <textarea name="body" required minLength={10} maxLength={3000} rows={4} defaultValue={notice?.body ?? ""} className={fieldClass} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          Category
          <select name="category" defaultValue={notice?.category ?? "RECRUITMENT"} className={fieldClass}>
            {NOTICE_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Publish at (UTC)
          <input
            name="publishAt"
            type="datetime-local"
            required
            defaultValue={notice?.publishAt?.slice(0, 16) ?? ""}
            className={fieldClass}
          />
        </label>
      </div>
      <label className={labelClass}>
        Expires at (UTC, optional)
        <input
          name="expireAt"
          type="datetime-local"
          defaultValue={notice?.expireAt?.slice(0, 16) ?? ""}
          className={fieldClass}
        />
      </label>
      <label className="flex items-center gap-3 font-mono text-xs font-semibold uppercase tracking-wide">
        <input name="pinned" type="checkbox" defaultChecked={notice?.pinned ?? false} className="h-4 w-4" />
        Pinned notice
      </label>
      <button type="submit" disabled={busy} className={buttonClass}>
        {busy ? "Saving…" : notice ? "Save notice" : "Add notice"}
      </button>
    </form>
  );
}

export function AdminNoticeEditButton({ notice, onEdit }: { notice: dto.NoticeDto; onEdit: () => void }) {
  return (
    <button
      type="button"
      onClick={onEdit}
      aria-label={`Edit ${notice.title}`}
      className="border-2 border-foreground bg-card px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide"
    >
      Edit
    </button>
  );
}

/** A-10: schedule, pin and expire notices; the API enforces the role on every read and write. */
export function AdminNoticesPage() {
  const { state: session } = useSession();
  const canWrite = canWriteNotices(session.kind === "ready" ? session.user : null);
  const [state, setState] = useState<AdminState>({ kind: "loading" });
  const [selected, setSelected] = useState<dto.NoticeDto | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    setActionError(null);
    apiGet<{ notices: dto.NoticeDto[] }>("/api/admin/notices")
      .then((data) => {
        if (active) setState({ kind: "ready", notices: data.notices });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: noticesMessageFor(error, "Could not load the notices") });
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
      await apiPost("/api/admin/notices", {
        ...(selected?.id ? { id: selected.id } : {}),
        title: field(values, "title"),
        body: field(values, "body"),
        category: field(values, "category"),
        pinned: values.has("pinned"),
        publishAt: field(values, "publishAt"),
        expireAt: field(values, "expireAt"),
      });
      setSelected(null);
      reload();
    } catch (error) {
      setActionError(noticesMessageFor(error, "Could not save the notice"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-8">
      <header className="admin-banner border-2 border-foreground p-6 sm:p-8">
        <p className="eyebrow font-mono text-xs uppercase tracking-widest">A-10</p>
        <h1 className="section-title mt-2">Notice board</h1>
        <p className="lead-text mt-3">Publish, pin, schedule and expire club notices.</p>
      </header>

      {busy ? (
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground" role="status">Saving…</p>
      ) : null}
      {actionError ? (
        <p className="border-2 border-destructive bg-card p-4 font-semibold text-destructive" role="alert">{actionError}</p>
      ) : null}
      {state.kind === "loading" ? <NoticesLoadingView /> : null}
      {state.kind === "error" ? <NoticesErrorView message={state.message} onRetry={reload} /> : null}

      {state.kind === "ready" ? (
        <>
          <AdminNoticeForm
            key={selected?.id ?? "new"}
            notice={selected}
            canWrite={canWrite}
            busy={busy}
            onSubmit={(event) => void save(event)}
          />

          <section className="space-y-3" aria-labelledby="admin-notices-title">
            <h2 id="admin-notices-title" className="font-heading text-2xl tracking-wide">
              All notices
            </h2>
            {state.notices.length === 0 ? (
              <p className="border-2 border-border bg-muted p-6" role="status">No notices yet.</p>
            ) : (
              <ul className="stagger-in space-y-3">
                {state.notices.map((notice) => (
                  <li key={notice.id} className="space-y-2 border-2 border-foreground bg-card p-4">
                    <div className="flex flex-wrap items-center gap-4">
                      <div className="min-w-48 flex-1">
                        <p className="font-semibold">{notice.title}</p>
                        <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
                          {notice.category} · {notice.pinned ? "Pinned" : "Not pinned"}
                        </p>
                      </div>
                      {canWrite ? (
                        <AdminNoticeEditButton notice={notice} onEdit={() => setSelected(notice)} />
                      ) : null}
                    </div>
                    <p className="whitespace-pre-line text-sm">{notice.body}</p>
                    <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
                      Publish {notice.publishAt?.replace("T", " ").slice(0, 16) ?? "—"} UTC · Expires{" "}
                      {notice.expireAt?.replace("T", " ").slice(0, 16) ?? "never"} UTC
                    </p>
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
