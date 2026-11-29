import { NOTICE_CATEGORIES } from "@diu-sec/contracts";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Pin } from "lucide-react";
import { apiGet, ApiError } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";
import { PageHero } from "../../shared/ui/PageHero";
import { SectionTitle } from "../../shared/ui/SectionTitle";

type NoticesState =
  | { kind: "loading" }
  | { kind: "ready"; notices: dto.NoticeDto[] }
  | { kind: "error"; message: string };

export function noticesMessageFor(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : fallback;
}

/** One optional category is the whole public filter; the API matches exact values. */
export function noticesUrl(category: string): string {
  const trimmed = category.trim();
  return trimmed ? `/api/notices?category=${encodeURIComponent(trimmed)}` : "/api/notices";
}

const chipClass = (active: boolean) =>
  `rounded-full border px-4 py-2 text-sm font-medium transition-colors duration-200 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
    active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted"
  }`;

export function NoticeCategoryFilter({ value }: { value: string }) {
  return (
    <nav aria-label="Notice categories" className="flex flex-wrap gap-2">
      <a href="/notices" aria-current={value === "" ? "page" : undefined} className={chipClass(value === "")}>
        All
      </a>
      {NOTICE_CATEGORIES.map((category) => (
        <a
          key={category}
          href={`/notices?category=${category}`}
          aria-current={value === category ? "page" : undefined}
          className={chipClass(value === category)}
        >
          {category}
        </a>
      ))}
    </nav>
  );
}

/** Defence in depth: the API filters too, but a cached or stale response must not show stale notices. */
export function isNoticeVisible(notice: dto.NoticeDto, now = Date.now()): boolean {
  if (notice.publishAt && Date.parse(notice.publishAt) > now) return false;
  if (notice.expireAt && Date.parse(notice.expireAt) <= now) return false;
  return true;
}

const publishedLabel = (publishAt: string) =>
  new Date(publishAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** The API already orders pinned first and then by publish time; cards preserve that order. */
export function NoticeList({ notices }: { notices: readonly dto.NoticeDto[] }) {
  const visible = notices.filter((notice) => isNoticeVisible(notice));
  if (visible.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground" role="status">
        There are no active notices in this category. Check back soon.
      </p>
    );
  }

  return (
    <ul className="stagger-in space-y-4">
      {visible.map((notice) => {
        const publishedAt = notice.publishAt ?? notice.createdAt;
        return (
          <li key={notice.id} className="card-lift rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="pill">{notice.category}</span>
              {notice.pinned ? (
                <span className="pill border-primary/40 text-primary">
                  <Pin aria-hidden="true" className="mr-1 size-3" />
                  Pinned
                </span>
              ) : null}
              <time
                dateTime={publishedAt}
                aria-label={`Published ${publishedLabel(publishedAt)}`}
                className="text-xs font-medium text-primary tabular-nums"
              >
                {publishedLabel(publishedAt)}
              </time>
            </div>
            <h3 className="mt-3 font-heading text-2xl leading-tight tracking-wide">{notice.title}</h3>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{notice.body}</p>
          </li>
        );
      })}
    </ul>
  );
}

export function NoticesLoadingView() {
  return (
    <div className="space-y-3" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading notices…</span>
      {[0, 1, 2].map((key) => (
        <div key={key} className="h-24 animate-pulse border-2 border-border bg-muted motion-reduce:animate-none" />
      ))}
    </div>
  );
}

export function NoticesErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="border-2 border-destructive bg-card p-6" role="alert">
      <p className="font-semibold text-destructive">Could not load the notices: {message}</p>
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

/** Module 10: live notices only, pinned first, with an optional category filter. */
export function NoticesPage() {
  const [searchParams] = useSearchParams();
  const category = searchParams.get("category") ?? "";
  const [state, setState] = useState<NoticesState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    apiGet<{ notices: dto.NoticeDto[] }>(noticesUrl(category))
      .then((data) => {
        if (active) setState({ kind: "ready", notices: data.notices });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: noticesMessageFor(error, "Could not load the notices") });
      });
    return () => {
      active = false;
    };
  }, [category, attempt]);

  return (
    <div className="space-y-10">
      <PageHero
        eyebrow="Stay informed"
        title="Notices"
        description="Recruitment drives, committee updates, contests and campus announcements — newest first."
      />

      <NoticeCategoryFilter value={category} />

      <section aria-labelledby="notices-heading" className="space-y-5">
        <SectionTitle id="notices-heading">{category ? `${category} notices` : "Latest notices"}</SectionTitle>
        {state.kind === "loading" ? <NoticesLoadingView /> : null}
        {state.kind === "error" ? (
          <NoticesErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
        ) : null}
        {state.kind === "ready" ? <NoticeList notices={state.notices} /> : null}
      </section>
    </div>
  );
}
