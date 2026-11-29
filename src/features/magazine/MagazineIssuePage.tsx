import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { apiGet } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";
import { magazineMessageFor } from "./MagazinePage";

type IssueState =
  | { kind: "loading" }
  | { kind: "ready"; issue: dto.MagazineIssueDetailDto }
  | { kind: "error"; message: string };

/** The API stores article bodies as text; blank lines are the paragraph breaks. */
export function splitArticleBody(body: string): string[] {
  return body
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

export function MagazineIssueDetailView({ issue }: { issue: dto.MagazineIssueDetailDto }) {
  return (
    <article className="space-y-8">
      <header className="hero-surface border-2 border-foreground p-6 sm:p-10">
        <a href="/magazine" className="link-underline font-mono text-xs font-semibold uppercase tracking-wide text-primary">
          ← All issues
        </a>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="pill">Issue {issue.number}</span>
          {issue.featured ? <span className="pill">Featured</span> : null}
        </div>
        <h1 className="page-title mt-3">{issue.title}</h1>
        {issue.publishedAt ? (
          <time dateTime={issue.publishedAt} className="mt-4 block font-mono text-xs uppercase tracking-wide">
            {issue.publishedAt.slice(0, 10)}
          </time>
        ) : null}
      </header>

      {issue.coverUrl ? (
        <img
          src={issue.coverUrl}
          alt=""
          width={960}
          height={540}
          className="w-full border-2 border-foreground object-cover"
        />
      ) : null}
      {issue.pdfUrl ? (
        <a
          href={issue.pdfUrl}
          download
          className="inline-block border-2 border-foreground bg-primary px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary"
        >
          Download PDF
        </a>
      ) : null}

      <section className="space-y-6" aria-labelledby="issue-articles-title">
        <h2 id="issue-articles-title" className="font-heading text-2xl tracking-wide">
          Articles
        </h2>
        {issue.articles.length === 0 ? (
          <p className="border-2 border-border bg-muted p-6" role="status">
            No articles have been approved for this issue yet.
          </p>
        ) : (
          <div className="space-y-6">
            {issue.articles.map((article) => (
              <article key={article.id} className="space-y-3 border-2 border-foreground bg-card p-5">
                <h3 className="font-heading text-2xl tracking-wide">{article.title}</h3>
                {article.authorName ? (
                  <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">By {article.authorName}</p>
                ) : null}
                {splitArticleBody(article.body).map((paragraph, index) => (
                  <p key={index} className="leading-relaxed">
                    {paragraph}
                  </p>
                ))}
              </article>
            ))}
          </div>
        )}
      </section>
    </article>
  );
}

export function MagazineIssueLoadingView() {
  return (
    <div className="space-y-3" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading issue…</span>
      {[0, 1, 2].map((key) => (
        <div key={key} className="h-24 animate-pulse border-2 border-border bg-muted motion-reduce:animate-none" />
      ))}
    </div>
  );
}

export function MagazineIssueErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="border-2 border-destructive bg-card p-6" role="alert">
      <p className="font-semibold text-destructive">Could not load the issue: {message}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 border-2 border-foreground bg-primary px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary"
        >
          Retry
        </button>
      ) : null}
    </div>
  );
}

/** Module 06 detail: only published issues are returned by the API. */
export function MagazineIssuePage() {
  const { issueId = "" } = useParams();
  const [state, setState] = useState<IssueState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    if (!issueId) {
      setState({ kind: "error", message: "Magazine issue not found" });
      return () => {
        active = false;
      };
    }
    setState({ kind: "loading" });
    apiGet<dto.MagazineIssueDetailDto>(`/api/magazine/${encodeURIComponent(issueId)}`)
      .then((issue) => {
        if (active) setState({ kind: "ready", issue });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: magazineMessageFor(error, "Could not load the issue") });
      });
    return () => {
      active = false;
    };
  }, [issueId, attempt]);

  return (
    <section className="space-y-8">
      {state.kind === "loading" ? <MagazineIssueLoadingView /> : null}
      {state.kind === "error" ? (
        <MagazineIssueErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
      ) : null}
      {state.kind === "ready" ? <MagazineIssueDetailView issue={state.issue} /> : null}
    </section>
  );
}
