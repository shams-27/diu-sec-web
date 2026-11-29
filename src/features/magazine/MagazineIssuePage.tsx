import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Download } from "lucide-react";
import { apiGet } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";
import { PageHero } from "../../shared/ui/PageHero";
import { SectionTitle } from "../../shared/ui/SectionTitle";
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

function longDate(value: string): string {
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function MagazineIssueDetailView({ issue }: { issue: dto.MagazineIssueDetailDto }) {
  return (
    <div className="space-y-8">
      <PageHero eyebrow={`Issue ${issue.number}`} title={issue.title}>
        <div className="flex flex-wrap items-center gap-3">
          {issue.pdfUrl ? (
            <a
              href={issue.pdfUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Download aria-hidden="true" className="size-4" />
              Download issue PDF
            </a>
          ) : null}
          {issue.publishedAt ? (
            <p className="text-sm font-medium text-primary tabular-nums">Published {longDate(issue.publishedAt)}</p>
          ) : null}
        </div>
      </PageHero>

      <section aria-labelledby="articles-heading" className="space-y-5">
        <SectionTitle id="articles-heading">In this issue</SectionTitle>
        {issue.articles.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
            Articles for this issue are being prepared. You can still download the full PDF above.
          </p>
        ) : (
          <ul className="space-y-5">
            {issue.articles.map((article) => (
              <li key={article.id} className="card-lift rounded-2xl border border-border bg-card p-6 shadow-sm">
                <h3 className="font-heading text-2xl tracking-wide">{article.title}</h3>
                <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-primary">{article.authorName}</p>
                <div className="mt-4 space-y-3 text-sm leading-relaxed text-muted-foreground">
                  {splitArticleBody(article.body).map((paragraph, index) => (
                    <p key={index} className="whitespace-pre-wrap">{paragraph}</p>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <a
        href="/magazine"
        className="inline-block rounded-md border border-border px-4 py-2 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        ← All issues
      </a>
    </div>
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
    <div className="space-y-8">
      {state.kind === "loading" ? <MagazineIssueLoadingView /> : null}
      {state.kind === "error" ? (
        <MagazineIssueErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
      ) : null}
      {state.kind === "ready" ? <MagazineIssueDetailView issue={state.issue} /> : null}
    </div>
  );
}
