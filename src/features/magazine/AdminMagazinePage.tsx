import { BookOpen } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { apiGet, apiPost } from "../../shared/api/client";
import { useSession } from "../../shared/auth/use-session";
import type { dto, SessionUser } from "../../shared/contracts";
import { MagazineErrorView, MagazineLoadingView, magazineMessageFor } from "./MagazinePage";

type AdminState =
  | { kind: "loading" }
  | { kind: "ready"; data: dto.MagazineAdminDto }
  | { kind: "error"; message: string };

const inputClass =
  "mt-1 w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const buttonClass =
  "rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const primaryButtonClass =
  "w-fit rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const local = (date: string | null) => (date ? date.slice(0, 16) : "");
const shortDate = (date: string) => new Date(date).toLocaleDateString("en-GB", { timeZone: "UTC" });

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

  if (issue) {
    return (
      <form onSubmit={onSubmit} className="mt-4 grid gap-3 sm:grid-cols-2" aria-label={`Edit issue ${issue.number}`}>
        <input type="hidden" name="id" value={issue.id} />
        <input type="hidden" name="pdfUrl" value={issue.pdfUrl ?? ""} />
        {issue.coverUrl ? <input type="hidden" name="coverUrl" value={issue.coverUrl} /> : null}
        <input name="pdf" type="file" accept="application/pdf" className="sr-only" tabIndex={-1} />
        <input name="cover" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} />
        <label className="text-xs font-medium">
          Issue number
          <input name="number" type="number" min={1} max={999} defaultValue={issue.number} required disabled={busy} className={inputClass} />
        </label>
        <label className="text-xs font-medium">
          Title
          <input name="title" defaultValue={issue.title} required disabled={busy} className={inputClass} />
        </label>
        <label className="text-xs font-medium sm:col-span-2">
          Published at (UTC)
          <input name="publishedAt" type="datetime-local" defaultValue={local(issue.publishedAt)} disabled={busy} className={inputClass} />
        </label>
        <label className="flex items-center gap-2 text-xs font-medium">
          <input name="featured" type="checkbox" defaultChecked={issue.featured} disabled={busy} className="h-4 w-4 rounded border-border" />
          Feature this issue
        </label>
        <p className="text-xs text-muted-foreground sm:col-span-2">The current PDF and cover are kept when you save.</p>
        <button type="submit" disabled={busy} className={`${buttonClass} sm:col-span-2`}>Save issue</button>
      </form>
    );
  }

  return (
    <form onSubmit={onSubmit} className="mt-4 grid gap-3 sm:grid-cols-2" aria-label="New magazine issue">
      <label className="text-xs font-medium">
        Issue number
        <input name="number" type="number" min={1} max={999} required disabled={busy} className={inputClass} />
      </label>
      <label className="text-xs font-medium">
        Title
        <input name="title" required minLength={2} maxLength={150} disabled={busy} className={inputClass} />
      </label>
      <label className="text-xs font-medium sm:col-span-2">
        Issue PDF
        <input name="pdf" type="file" accept="application/pdf" required disabled={busy} className={inputClass} />
      </label>
      <label className="text-xs font-medium">
        Cover image (optional)
        <input name="cover" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} className={inputClass} />
      </label>
      <label className="text-xs font-medium">
        Published at (UTC, optional)
        <input name="publishedAt" type="datetime-local" disabled={busy} className={inputClass} />
      </label>
      <label className="flex items-center gap-2 text-xs font-medium">
        <input name="featured" type="checkbox" disabled={busy} className="h-4 w-4 rounded border-border" />
        Feature this issue
      </label>
      <button type="submit" disabled={busy} className={`${primaryButtonClass} sm:col-span-2`}>Create issue</button>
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
    <form
      onSubmit={(event) => {
        const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        const values = new FormData(event.currentTarget);
        if (submitter?.value) values.set("decision", submitter.value);
        onSubmit?.(event);
      }}
      className="min-w-[220px] space-y-2"
      aria-label={`Moderate ${article.title}`}
    >
      <input type="hidden" name="id" value={article.id} />
      <label className="block text-xs font-medium">
        Assign to issue
        <select name="issueId" defaultValue={article.issueId ?? ""} required disabled={busy} className={inputClass}>
          <option value="">No issue</option>
          {issues.map((issue) => (
            <option key={issue.id} value={issue.id}>Issue {issue.number} · {issue.title}</option>
          ))}
        </select>
      </label>
      <details>
        <summary className="cursor-pointer text-xs font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Edit before deciding
        </summary>
        <div className="mt-2 space-y-2">
          <label className="block text-xs font-medium">
            Title
            <input name="title" defaultValue={article.title} disabled={busy} className={inputClass} />
          </label>
          <label className="block text-xs font-medium">
            Body
            <textarea name="body" defaultValue={article.body} rows={3} disabled={busy} className={inputClass} />
          </label>
        </div>
      </details>
      <div className="flex flex-wrap gap-2">
        <button type="submit" name="decision" value="APPROVE" disabled={busy} className={primaryButtonClass}>Approve</button>
        <button type="submit" name="decision" value="REJECT" disabled={busy} className={buttonClass}>Reject</button>
      </div>
    </form>
  );
}

/** A-07: issues, article counts and the submitted-article queue from one admin read. */
export function AdminMagazinePage() {
  const { state: session } = useSession();
  const canWrite = canWriteMagazine(session.kind === "ready" ? session.user : null);
  const [state, setState] = useState<AdminState>({ kind: "loading" });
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
        ...(values.get("id") ? { id: String(values.get("id")) } : {}),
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
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const values = new FormData(event.currentTarget);
    if (submitter?.value) values.set("decision", submitter.value);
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
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">A-07</p>
        <h1 className="mt-2 font-heading text-4xl tracking-wide">Magazine CMS</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Publish issue PDFs and review student articles before they go live.
        </p>
      </div>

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
          <section className="rounded-2xl border border-border bg-card p-4 card-lift sm:p-5">
            <h2 className="font-heading text-2xl tracking-wide">New issue</h2>
            <AdminMagazineIssueForm canWrite={canWrite} busy={busy} onSubmit={(event) => void saveIssue(event)} />
          </section>

          <section className="space-y-4">
            <h2 className="flex items-center gap-2 font-heading text-2xl tracking-wide">
              <BookOpen aria-hidden className="h-5 w-5 text-primary" />
              Issues
            </h2>
            {issues.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                No magazine issues yet. Add the first one above.
              </p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {issues.map((issue) => (
                  <article key={issue.id} className="rounded-2xl border border-border bg-card p-4 card-lift sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-heading text-2xl tracking-wide">Issue {issue.number}</h3>
                        <p className="break-words text-sm text-muted-foreground">{issue.title}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {issue.publishedAt ? <span className="pill">Published</span> : <span className="pill">Draft</span>}
                        {issue.featured ? <span className="pill">Featured</span> : null}
                      </div>
                    </div>
                    <p className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      <a href={issue.pdfUrl ?? "#"} target="_blank" rel="noreferrer" className="font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        Download PDF
                      </a>
                      <span>{issue.articleCount} articles</span>
                      {issue.publishedAt ? (
                        <span className="tabular-nums">{shortDate(issue.publishedAt)}</span>
                      ) : null}
                    </p>
                    <details className="mt-4">
                      <summary className="cursor-pointer text-sm font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        Edit issue
                      </summary>
                      <AdminMagazineIssueForm
                        issue={issue}
                        canWrite={canWrite}
                        busy={busy}
                        onSubmit={(event) => void saveIssue(event)}
                      />
                    </details>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-4">
            <h2 className="font-heading text-2xl tracking-wide">Articles awaiting review</h2>
            {articles.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                No submitted articles right now.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="bg-muted text-xs uppercase tracking-wide">
                    <tr>
                      <th scope="col" className="px-3 py-2">Article</th>
                      <th scope="col" className="px-3 py-2">Author</th>
                      <th scope="col" className="px-3 py-2">Submitted</th>
                      <th scope="col" className="px-3 py-2">Decision</th>
                    </tr>
                  </thead>
                  <tbody>
                    {articles.map((article) => (
                      <tr key={article.id} className="border-t border-border align-top">
                        <td className="max-w-[320px] px-3 py-2">
                          <span className="pill">Submitted</span>
                          <p className="mt-2 font-medium">{article.title}</p>
                          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{article.body}</p>
                        </td>
                        <td className="px-3 py-2">{article.authorName}</td>
                        <td className="whitespace-nowrap px-3 py-2 tabular-nums text-muted-foreground">
                          {shortDate(article.createdAt)}
                        </td>
                        <td className="px-3 py-2">
                          <AdminArticleModerationForm
                            article={article}
                            issues={issues}
                            canWrite={canWrite}
                            busy={busy}
                            onSubmit={(event) => void moderate(event, article)}
                          />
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
