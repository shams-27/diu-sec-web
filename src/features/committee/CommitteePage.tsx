import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { sessionFilterSchema } from "@diu-sec/contracts";
import { apiGet, ApiError } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";
import { PageHero } from "../../shared/ui/PageHero";
import { SectionTitle } from "../../shared/ui/SectionTitle";

type CommitteeState =
  | { kind: "loading" }
  | { kind: "ready"; data: dto.CommitteeDto }
  | { kind: "error"; message: string };

export function committeeMessageFor(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : fallback;
}

/** Admin filter: the A-03 form still selects a session by year. */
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

function socialLinks(value: unknown): { label: string; url: string }[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  return Object.entries(value as Record<string, unknown>)
    .filter(([, url]) => typeof url === "string" && url.startsWith("http"))
    .map(([label, url]) => ({ label, url: url as string }));
}

export function CommitteeSessions({
  sessions,
  selected,
}: {
  sessions: readonly dto.SessionDto[];
  selected: dto.SessionDto | null;
}) {
  return (
    <section aria-labelledby="sessions-heading" className="space-y-4">
      <SectionTitle id="sessions-heading">Browse sessions</SectionTitle>
      {sessions.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          No committee sessions have been published yet.
        </p>
      ) : (
        <nav aria-label="Committee sessions" className="flex flex-wrap gap-2">
          {sessions.map((session) => (
            <Link
              key={session.id}
              to={`/committee?year=${session.year}`}
              aria-current={selected?.id === session.id ? "page" : undefined}
              className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors duration-200 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                selected?.id === session.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card hover:bg-muted"
              }`}
            >
              {session.year}
              {session.isCurrent ? " · current" : ""}
            </Link>
          ))}
        </nav>
      )}
    </section>
  );
}

export function CommitteeMembers({
  session,
  members,
}: {
  session: dto.SessionDto | null;
  members: readonly dto.CommitteeMemberDto[];
}) {
  return (
    <section aria-labelledby="members-heading" className="space-y-5">
      <div>
        <SectionTitle id="members-heading">
          {session ? `${session.label} (${session.year})` : "Committee members"}
        </SectionTitle>
        <p className="mt-2 text-sm text-muted-foreground">
          {members.length} {members.length === 1 ? "member" : "members"} in this panel.
        </p>
      </div>
      {members.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          No committee members have been added to this session yet.
        </p>
      ) : (
        <ul className="stagger-in grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {members.map((member) => {
            const links = socialLinks(member.socialLinks);
            return (
              <li key={member.id} className="card-lift rounded-2xl border border-border bg-card p-5 shadow-sm">
                <div className="flex items-start gap-4">
                  {member.photoUrl ? (
                    <img
                      src={member.photoUrl}
                      alt=""
                      className="size-16 rounded-xl border border-border object-cover"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="grid size-16 shrink-0 place-items-center rounded-xl bg-muted font-heading text-2xl text-primary"
                    >
                      {member.name.slice(0, 1)}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="font-heading text-xl leading-tight">{member.name}</p>
                    <p className="mt-1 text-sm font-semibold text-primary">{member.title}</p>
                    {member.batch ? (
                      <p className="mt-1 text-xs text-muted-foreground">Batch {member.batch}</p>
                    ) : null}
                  </div>
                </div>
                {links.length > 0 ? (
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">
                    {links.map((link) => (
                      <a
                        key={link.url}
                        href={link.url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-md text-xs font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {link.label} ↗
                      </a>
                    ))}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Module 02: one read keeps every session available while the URL chooses the panel. */
export function CommitteePage() {
  const [searchParams] = useSearchParams();
  const [state, setState] = useState<CommitteeState>({ kind: "loading" });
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
  const parsed = sessionFilterSchema.safeParse({ year: searchParams.get("year") ?? "" });
  const selected =
    sessions.find((session) => session.year === (parsed.success ? parsed.data.year : undefined)) ??
    sessions.find((session) => session.isCurrent) ??
    sessions[0] ??
    null;
  const members =
    state.kind === "ready"
      ? state.data.members.filter((member) => member.sessionId === selected?.id)
      : [];

  return (
    <div className="space-y-10">
      <PageHero
        eyebrow="Leadership"
        title="Executive committee"
        description="The students who plan the sessions, run the wings and keep every club programme moving. Browse the team by year."
      />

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
          <CommitteeSessions sessions={sessions} selected={selected} />
          <CommitteeMembers session={selected} members={members} />
        </>
      ) : null}
    </div>
  );
}
