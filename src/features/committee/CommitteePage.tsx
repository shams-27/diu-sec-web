import { useEffect, useState } from "react";
import { apiGet, ApiError } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";

type CommitteeState =
  | { kind: "loading" }
  | { kind: "ready"; data: dto.CommitteeDto }
  | { kind: "error"; message: string };

export function committeeMessageFor(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : fallback;
}

/** Module 02 filter: selecting a year narrows the cards without losing the other options. */
export function CommitteeYearFilter({
  years,
  value,
  onChange,
}: {
  years: readonly number[];
  value: string;
  onChange?: (year: string) => void;
}) {
  return (
    <div className="w-full max-w-xs">
      <label htmlFor="committee-year" className="font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Session year
      </label>
      <select
        id="committee-year"
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
        className="mt-2 w-full border-2 border-foreground bg-background px-3 py-2 text-sm"
      >
        <option value="">All sessions</option>
        {years.map((year) => (
          <option key={year} value={year}>
            {year}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Pure card list: the API returns flat members, so the session map supplies the year label. */
export function CommitteeCards({
  sessions,
  members,
}: {
  sessions: readonly dto.SessionDto[];
  members: readonly dto.CommitteeMemberDto[];
}) {
  if (members.length === 0) {
    return (
      <p className="border-2 border-border bg-muted p-6" role="status">
        No committee members for this session.
      </p>
    );
  }

  const years = new Map(sessions.map((session) => [session.id, session.year]));

  return (
    <ul className="stagger-in grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {members.map((member) => {
        const links = Object.entries(member.socialLinks ?? {});
        return (
          <li key={member.id} className="card-lift border-2 border-foreground bg-card p-5">
            <div className="flex items-center gap-4">
              {member.photoUrl ? (
                <img
                  src={member.photoUrl}
                  alt=""
                  width={64}
                  height={64}
                  className="h-16 w-16 border-2 border-foreground object-cover"
                />
              ) : null}
              <div>
                <h3 className="font-heading text-2xl tracking-wide">{member.name}</h3>
                <p className="font-mono text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                  {member.title}
                </p>
              </div>
            </div>
            <dl className="mt-4 space-y-1 text-sm">
              <div className="flex gap-2">
                <dt className="font-mono text-xs uppercase tracking-wide text-muted-foreground">Batch</dt>
                <dd>{member.batch ?? "—"}</dd>
              </div>
              {years.has(member.sessionId) ? (
                <div className="flex gap-2">
                  <dt className="font-mono text-xs uppercase tracking-wide text-muted-foreground">Session</dt>
                  <dd>{years.get(member.sessionId)}</dd>
                </div>
              ) : null}
            </dl>
            {links.length ? (
              <ul className="mt-4 flex flex-wrap gap-3">
                {links.map(([label, url]) => (
                  <li key={label}>
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="link-underline font-mono text-xs font-semibold uppercase tracking-wide text-primary"
                    >
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/** Shared fetch-error state for the public and admin committee views. */
export function CommitteeErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="border-2 border-destructive bg-card p-6" role="alert">
      <p className="font-semibold text-destructive">Could not load the committee: {message}</p>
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

/** Module 02: one unfiltered read keeps the year options available while filtering locally. */
export function CommitteePage() {
  const [state, setState] = useState<CommitteeState>({ kind: "loading" });
  const [year, setYear] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    apiGet<dto.CommitteeDto>("/api/committee")
      .then((data) => {
        if (active) setState({ kind: "ready", data });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: committeeMessageFor(error, "Could not load the committee") });
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  const sessions = state.kind === "ready" ? state.data.sessions : [];
  const years = [...new Set(sessions.map((session) => session.year))].sort((a, b) => b - a);
  const members =
    state.kind === "ready"
      ? state.data.members.filter((member) => {
          if (!year) return true;
          const session = sessions.find((entry) => entry.id === member.sessionId);
          return session ? String(session.year) === year : false;
        })
      : [];

  return (
    <section className="space-y-8">
      <header className="hero-surface border-2 border-foreground p-6 sm:p-10">
        <p className="eyebrow font-mono text-xs uppercase tracking-widest">02 · Committee</p>
        <h1 className="page-title mt-2">Meet the committee</h1>
        <p className="lead-text mt-4">
          The students organising DIU SEC sessions, events and wings — browse the panel for any year.
        </p>
      </header>

      {state.kind === "loading" ? (
        <div className="space-y-3" aria-live="polite" aria-busy="true">
          <span className="sr-only">Loading committee…</span>
          {[0, 1, 2].map((key) => (
            <div key={key} className="h-24 animate-pulse border-2 border-border bg-muted motion-reduce:animate-none" />
          ))}
        </div>
      ) : null}

      {state.kind === "error" ? (
        <CommitteeErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
      ) : null}

      {state.kind === "ready" ? (
        <>
          <CommitteeYearFilter years={years} value={year} onChange={setYear} />
          <CommitteeCards sessions={sessions} members={members} />
        </>
      ) : null}
    </section>
  );
}
