import { NOTICE_CATEGORIES } from "@diu-sec/contracts";
import { useEffect, useState } from "react";
import { apiGet, ApiError } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";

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

export function NoticeCategoryFilter({
  value,
  onChange,
}: {
  value: string;
  onChange?: (category: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Filter notices by category">
      {["", ...NOTICE_CATEGORIES].map((category) => (
        <button
          key={category || "all"}
          type="button"
          value={category}
          aria-pressed={value === category}
          onClick={() => onChange?.(category)}
          className="border-2 border-foreground bg-card px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wide aria-pressed:bg-primary aria-pressed:text-primary-foreground"
        >
          {category || "All"}
        </button>
      ))}
    </div>
  );
}

/** Defence in depth: the API filters too, but a cached or stale response must not show stale notices. */
export function isNoticeVisible(notice: dto.NoticeDto, now = Date.now()): boolean {
  if (notice.publishAt && Date.parse(notice.publishAt) > now) return false;
  if (notice.expireAt && Date.parse(notice.expireAt) <= now) return false;
  return true;
}

/** The API already orders pinned first and then by publish time; cards preserve that order. */
export function NoticeList({ notices }: { notices: readonly dto.NoticeDto[] }) {
  const visible = notices.filter((notice) => isNoticeVisible(notice));
  if (visible.length === 0) {
    return (
      <p className="border-2 border-border bg-muted p-6" role="status">
        No notices have been published yet.
      </p>
    );
  }

  return (
    <ul className="stagger-in grid gap-5 md:grid-cols-2">
      {visible.map((notice) => (
        <li key={notice.id} className="card-lift space-y-3 border-2 border-foreground bg-card p-5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="pill">{notice.category}</span>
            {notice.pinned ? <span className="pill">Pinned</span> : null}
          </div>
          <h2 className="font-heading text-2xl tracking-wide">{notice.title}</h2>
          <p className="whitespace-pre-line text-sm">{notice.body}</p>
          <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
            Published {notice.publishAt?.slice(0, 10) ?? "—"}
            {notice.expireAt ? ` · Expires ${notice.expireAt.slice(0, 10)}` : ""}
          </p>
        </li>
      ))}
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
  const [state, setState] = useState<NoticesState>({ kind: "loading" });
  const [category, setCategory] = useState("");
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
    <section className="space-y-8">
      <header className="hero-surface border-2 border-foreground p-6 sm:p-10">
        <p className="eyebrow font-mono text-xs uppercase tracking-widest">10 · Notices</p>
        <h1 className="page-title mt-2">Notices</h1>
        <p className="lead-text mt-4">Deadlines, recruitment drives and updates from the club.</p>
      </header>

      <NoticeCategoryFilter value={category} onChange={setCategory} />
      {state.kind === "loading" ? <NoticesLoadingView /> : null}
      {state.kind === "error" ? (
        <NoticesErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
      ) : null}
      {state.kind === "ready" ? <NoticeList notices={state.notices} /> : null}
    </section>
  );
}
