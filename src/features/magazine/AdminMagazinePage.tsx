import { useEffect, useState, type FormEvent } from "react";
import { apiGet, apiPost } from "../../shared/api/client";
import { useSession } from "../../shared/auth/use-session";
import type { dto, SessionUser } from "../../shared/contracts";
import { MagazineErrorView, MagazineLoadingView, magazineMessageFor } from "./MagazinePage";

type AdminState =
  | { kind: "loading" }
  | { kind: "ready"; data: dto.MagazineAdminDto }
  | { kind: "error"; message: string };

const fieldClass = "mt-2 w-full border-2 border-foreground bg-background px-3 py-2 text-sm disabled:opacity-60";
const labelClass = "block font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground";
const buttonClass =
  "border-2 border-foreground bg-primary px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary disabled:opacity-50";

/** Presentation only: A-07 permissions are re-checked by the API on every write. */
export function canWriteMagazine(user: SessionUser | null): boolean {
  if (!user) return false;
  return (
    user.role === "SUPER_ADMIN" ||
    user.role === "GENERAL_SECRETARY" ||
    user.role === "PUBLICATION_EDITOR"
  );
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the file"));
    reader.readAsDataURL(file);
  });
}

/** A-07 issue editor: new files are read as data URLs; omitted URLs preserve stored files. */
export function AdminMagazineIssueForm({
  issue,
  canWrite = true,
  busy = false,
  onSubmit,
}: {
  issue?: dto.MagazineIssueDto | null;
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
    <form onSubmit={onSubmit} className="space-y-4 border-2 border-foreground bg-card p-5" aria-label="Magazine issue editor">
      <h2 className="font-heading text-2xl tracking-wide">{issue ? "Edit issue" : "Add issue"}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          Number
          <input
            name="number"
            type="number"
            required
            min={1}
            max={999}
            defaultValue={issue?.number ?? ""}
            className={fieldClass}
          />
        </label>
        <label className={labelClass}>
          Published at (UTC)
          <input
            name="publishedAt"
            type="datetime-local"
            defaultValue={issue?.publishedAt?.slice(0, 16) ?? ""}
            className={fieldClass}
          />
        </label>
      </div>
      <label className={labelClass}>
        Title
        <input name="title" required minLength={2} maxLength={150} defaultValue={issue?.title ?? ""} className={fieldClass} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          PDF
          <input name="pdf" type="file" accept="application/pdf" required={!issue} className="mt-2 w-full text-sm" />
        </label>
        <label className={labelClass}>
          Cover image
          <input name="cover" type="file" accept="image/jpeg,image/png,image/webp" className="mt-2 w-full text-sm" />
        </label>
      </div>
      <input name="pdfUrl" type="hidden" defaultValue={issue?.pdfUrl ?? ""} />
      <input name="coverUrl" type="hidden" defaultValue={issue?.coverUrl ?? ""} />
      <label className="flex items-center gap-3 font-mono text-xs font-semibold uppercase tracking-wide">
        <input name="featured" type="checkbox" defaultChecked={issue?.featured ?? false} className="h-4 w-4" />
        Featured issue
      </label>
      <button type="submit" disabled={busy} className={buttonClass}>
        {busy ? "Saving…" : issue ? "Save issue" : "Add issue"}
      </button>
    </form>
  );
}

/** REJECT sends no issue (which would reassign it) and no unchanged text (which could fail min length). */
export function moderationPayload(values: FormData, article: dto.MagazineArticleDto): Record<string, unknown> {
  const decision = String(values.get("decision") ?? "APPROVE");
  const payload: Record<string, unknown> = { decision };
  if (decision === "APPROVE") payload.issueId = String(values.get("issueId") ?? "");
  const title = String(values.get("title") ?? "");
  if (title !== article.title) payload.title = title;
  const body = String(values.get("body") ?? "");
  if (body !== article.body) payload.body = body;
  return payload;
}

/** One native form per queued article keeps edits scoped to the article being moderated. */
export function AdminArticleModerationForm({
  article,
  issues,
  canWrite = true,
  busy = false,
  onSubmit,
}: {
  article: dto.MagazineArticleDto;
  issues: readonly dto.MagazineIssueDto[];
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
    <form onSubmit={onSubmit} className="space-y-4 border-2 border-foreground bg-card p-5" aria-label={`Moderate ${article.title}`}>
      <div>
        <h3 className="font-heading text-xl tracking-wide">{article.title}</h3>
        <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
          {article.authorName ?? "Unknown author"}
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          Decision
          <select name="decision" defaultValue="APPROVE" className={fieldClass}>
            <option value="APPROVE">Approve</option>
            <option value="REJECT">Reject</option>
          </select>
        </label>
        <label className={labelClass}>
          Issue (required to approve)
          <select name="issueId" defaultValue={article.issueId ?? issues[0]?.id ?? ""} className={fieldClass}>
            <option value="">Choose an issue</option>
            {issues.map((entry) => (
              <option key={entry.id} value={entry.id}>
                Issue {entry.number} — {entry.title}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className={labelClass}>
        Title
        <input name="title" defaultValue={article.title} maxLength={150} className={fieldClass} />
      </label>
      <label className={labelClass}>
        Body
        <textarea name="body" defaultValue={article.body} rows={4} maxLength={10000} className={fieldClass} />
      </label>
      <button type="submit" disabled={busy} className={buttonClass}>
        {busy ? "Saving…" : "Moderate article"}
      </button>
    </form>
  );
}

/** A-07: issues, article counts and the submitted-article queue from one admin read. */
export function AdminMagazinePage() {
  const { state: session } = useSession();
  const canWrite = canWriteMagazine(session.kind === "ready" ? session.user : null);
  const [state, setState] = useState<AdminState>({ kind: "loading" });
  const [selected, setSelected] = useState<dto.MagazineIssueDto | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    setActionError(null);
    apiGet<dto.MagazineAdminDto>("/api/admin/magazine")
      .then((data) => {
        if (active) setState({ kind: "ready", data });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: magazineMessageFor(error, "Could not load the magazine") });
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  function reload() {
    setAttempt((value) => value + 1);
  }

  async function saveIssue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite || busy) return;
    const values = new FormData(event.currentTarget);
    const pdf = values.get("pdf");
    const cover = values.get("cover");
    setBusy(true);
    setActionError(null);
    try {
      const body: Record<string, unknown> = {
        ...(selected?.id ? { id: selected.id } : {}),
        number: Number(values.get("number")),
        title: String(values.get("title") ?? ""),
        featured: values.has("featured"),
        publishedAt: String(values.get("publishedAt") ?? ""),
        pdfUrl: String(values.get("pdfUrl") ?? ""),
        coverUrl: String(values.get("coverUrl") ?? ""),
      };
      if (pdf instanceof File && pdf.size > 0) body.pdf = await fileToDataUrl(pdf);
      if (cover instanceof File && cover.size > 0) body.cover = await fileToDataUrl(cover);
      await apiPost("/api/admin/magazine", body);
      setSelected(null);
      reload();
    } catch (error) {
      setActionError(magazineMessageFor(error, "Could not save the issue"));
    } finally {
      setBusy(false);
    }
  }

  async function moderate(event: FormEvent<HTMLFormElement>, article: dto.MagazineArticleDto) {
    event.preventDefault();
    if (!canWrite || busy) return;
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setActionError(null);
    try {
      await apiPost(
        `/api/admin/magazine/articles/${encodeURIComponent(article.id)}/moderate`,
        moderationPayload(values, article),
      );
      reload();
    } catch (error) {
      setActionError(magazineMessageFor(error, "Could not moderate the article"));
    } finally {
      setBusy(false);
    }
  }

  const issues = state.kind === "ready" ? state.data.issues : [];
  const articles = state.kind === "ready" ? state.data.articles : [];

  return (
    <section className="space-y-8">
      <header className="admin-banner border-2 border-foreground p-6 sm:p-8">
        <p className="eyebrow font-mono text-xs uppercase tracking-widest">A-07</p>
        <h1 className="section-title mt-2">Magazine</h1>
        <p className="lead-text mt-3">Publish issues and moderate submitted articles.</p>
      </header>

      {busy ? (
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground" role="status">Saving…</p>
      ) : null}
      {actionError ? (
        <p className="border-2 border-destructive bg-card p-4 font-semibold text-destructive" role="alert">
          {actionError}
        </p>
      ) : null}
      {state.kind === "loading" ? <MagazineLoadingView /> : null}
      {state.kind === "error" ? <MagazineErrorView message={state.message} onRetry={reload} /> : null}

      {state.kind === "ready" ? (
        <>
          <AdminMagazineIssueForm
            key={selected?.id ?? "new"}
            issue={selected}
            canWrite={canWrite}
            busy={busy}
            onSubmit={(event) => void saveIssue(event)}
          />

          <section className="space-y-3" aria-labelledby="admin-magazine-issues-title">
            <h2 id="admin-magazine-issues-title" className="font-heading text-2xl tracking-wide">
              Issues
            </h2>
            {issues.length === 0 ? (
              <p className="border-2 border-border bg-muted p-6" role="status">No issues yet.</p>
            ) : (
              <ul className="stagger-in space-y-3">
                {issues.map((entry) => (
                  <li key={entry.id} className="flex flex-wrap items-center gap-4 border-2 border-foreground bg-card p-4">
                    <div className="min-w-48 flex-1">
                      <p className="font-semibold">
                        Issue {entry.number} — {entry.title}
                      </p>
                      <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
                        {entry.articleCount} articles · {entry.publishedAt ? "Published" : "Draft"}
                        {entry.featured ? " · Featured" : ""}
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
                    ) : (
                      <span className="font-mono text-xs text-muted-foreground">Read only</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-3" aria-labelledby="admin-magazine-articles-title">
            <h2 id="admin-magazine-articles-title" className="font-heading text-2xl tracking-wide">
              Submitted articles
            </h2>
            {articles.length === 0 ? (
              <p className="border-2 border-border bg-muted p-6" role="status">No articles are waiting for moderation.</p>
            ) : (
              <div className="space-y-4">
                {articles.map((article) => (
                  <AdminArticleModerationForm
                    key={article.id}
                    article={article}
                    issues={issues}
                    canWrite={canWrite}
                    busy={busy}
                    onSubmit={(event) => void moderate(event, article)}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      ) : null}
    </section>
  );
}
