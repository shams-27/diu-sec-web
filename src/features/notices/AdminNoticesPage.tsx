import { NOTICE_CATEGORIES } from "@diu-sec/contracts";
import { Bell } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { apiGet, apiPost } from "../../shared/api/client";
import { useSession } from "../../shared/auth/use-session";
import type { dto, SessionUser } from "../../shared/contracts";
import { NoticesErrorView, NoticesLoadingView, noticesMessageFor } from "./NoticesPage";

type AdminState =
  | { kind: "loading" }
  | { kind: "ready"; notices: dto.NoticeDto[]; nowIso: string }
  | { kind: "error"; message: string };

const inputClass =
  "mt-1 w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const buttonClass =
  "rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const primaryButtonClass =
  "w-fit rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const local = (date: string | null) => (date ? date.slice(0, 16) : "");
const noticeStatus = (notice: dto.NoticeDto, now: number) =>
  notice.publishAt && Date.parse(notice.publishAt) > now
    ? "Scheduled"
    : notice.expireAt && Date.parse(notice.expireAt) <= now
      ? "Expired"
      : "Live";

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
  nowIso,
  canWrite = true,
  busy = false,
  onSubmit,
}: {
  notice?: dto.NoticeDto | null;
  nowIso?: string;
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
      className={notice ? "mt-3 grid gap-2 sm:grid-cols-2" : "mt-4 grid gap-3 sm:grid-cols-2"}
      aria-label={`${notice ? "Edit" : "Publish"} notice`}
    >
      {notice ? <input type="hidden" name="id" value={notice.id} /> : null}
      <label className="text-xs font-medium">
        Title
        <input
          name="title"
          required
          minLength={3}
          maxLength={150}
          defaultValue={notice?.title ?? ""}
          disabled={busy}
          className={inputClass}
        />
      </label>
      <label className="text-xs font-medium">
        Category
        <select
          name="category"
          defaultValue={notice?.category ?? "CAMPUS"}
          disabled={busy}
          className={inputClass}
        >
          {NOTICE_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>
      </label>
      <label className="text-xs font-medium sm:col-span-2">
        Body
        <textarea
          name="body"
          required
          minLength={10}
          maxLength={3000}
          rows={3}
          defaultValue={notice?.body ?? ""}
          disabled={busy}
          className={inputClass}
        />
      </label>
      <label className="text-xs font-medium">
        Publish at (UTC)
        <input
          name="publishAt"
          type="datetime-local"
          required
          defaultValue={notice ? local(notice.publishAt) : local(nowIso ?? new Date().toISOString())}
          disabled={busy}
          className={inputClass}
        />
      </label>
      <label className="text-xs font-medium">
        Expire at (UTC, optional)
        <input
          name="expireAt"
          type="datetime-local"
          defaultValue={notice?.expireAt ? local(notice.expireAt) : ""}
          disabled={busy}
          className={inputClass}
        />
      </label>
      <label className="flex items-center gap-2 text-xs font-medium">
        <input
          name="pinned"
          type="checkbox"
          defaultChecked={notice?.pinned ?? false}
          disabled={busy}
          className="h-4 w-4 rounded border-border"
        />
        Pin to top
      </label>
      <button
        type="submit"
        disabled={busy}
        className={`${notice ? buttonClass : primaryButtonClass} sm:col-span-2`}
      >
        {busy ? "Saving…" : notice ? "Save notice" : "Publish notice"}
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
      className="rounded-md bg-primary px-3 py-1 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    setActionError(null);
    apiGet<dto.NoticeAdminDto>("/api/admin/notices")
      .then((data) => {
        if (active) setState({ kind: "ready", notices: data.notices, nowIso: data.nowIso });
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
        ...(values.get("id") ? { id: field(values, "id") } : {}),
        title: field(values, "title"),
        body: field(values, "body"),
        category: field(values, "category"),
        pinned: values.has("pinned"),
        publishAt: field(values, "publishAt"),
        expireAt: field(values, "expireAt"),
      });
      reload();
    } catch (error) {
      setActionError(noticesMessageFor(error, "Could not save the notice"));
    } finally {
      setBusy(false);
    }
  }

  const now = state.kind === "ready" ? Date.parse(state.nowIso) : 0;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">A-10</p>
        <h1 className="mt-2 font-heading text-4xl tracking-wide">Notice board</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Publish, pin, schedule and expire club announcements.
        </p>
      </div>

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
          <section className="rounded-2xl border border-border bg-card p-4 card-lift sm:p-5">
            <h2 className="font-heading text-2xl tracking-wide">New notice</h2>
            <AdminNoticeForm
              canWrite={canWrite}
              busy={busy}
              nowIso={state.nowIso}
              onSubmit={(event) => void save(event)}
            />
          </section>

          <section className="space-y-4">
            <h2 className="flex items-center gap-2 font-heading text-2xl tracking-wide">
              <Bell aria-hidden className="h-5 w-5 text-primary" />
              All notices
            </h2>
            {state.notices.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                No notices yet. Publish the first one above.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full min-w-[800px] text-left text-sm">
                  <thead className="bg-muted text-xs uppercase tracking-wide">
                    <tr>
                      <th scope="col" className="px-3 py-2">Notice</th>
                      <th scope="col" className="px-3 py-2">Category</th>
                      <th scope="col" className="px-3 py-2">Status</th>
                      <th scope="col" className="px-3 py-2">Schedule</th>
                      <th scope="col" className="px-3 py-2">Edit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {state.notices.map((notice) => (
                      <tr key={notice.id} className="border-t border-border align-top">
                        <td className="max-w-[300px] px-3 py-2">
                          <p className="font-medium">{notice.title}</p>
                          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{notice.body}</p>
                          {notice.pinned ? <span className="pill mt-2">Pinned</span> : null}
                        </td>
                        <td className="px-3 py-2"><span className="pill">{notice.category}</span></td>
                        <td className="px-3 py-2"><span className="pill">{noticeStatus(notice, now)}</span></td>
                        <td className="whitespace-nowrap px-3 py-2 text-xs tabular-nums text-muted-foreground">
                          <span className="block">From {local(notice.publishAt).replace("T", " ")}</span>
                          {notice.expireAt ? <span className="block">To {local(notice.expireAt).replace("T", " ")}</span> : null}
                        </td>
                        <td className="min-w-[300px] px-3 py-2">
                          <details>
                            <summary className="cursor-pointer text-xs font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                              Edit notice
                            </summary>
                            <AdminNoticeForm
                              notice={notice}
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
