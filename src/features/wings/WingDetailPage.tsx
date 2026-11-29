import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { apiGet } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";
import { wingsMessageFor } from "./WingsPage";

type DetailState =
  | { kind: "loading" }
  | { kind: "ready"; wing: dto.WingDetailDto }
  | { kind: "error"; message: string };

const ROSTER_GROUPS: readonly { role: dto.RosterDto["role"]; heading: string }[] = [
  { role: "LEAD", heading: "Wing lead" },
  { role: "CORE", heading: "Core members" },
  { role: "MEMBER", heading: "Members" },
];

/** Module 03 detail: roles are grouped only when the API returns someone in them. */
export function WingDetailView({ wing }: { wing: dto.WingDetailDto }) {
  return (
    <article className="space-y-8">
      <header className="hero-surface border-2 border-foreground p-6 sm:p-10">
        <a href="/wings" className="link-underline font-mono text-xs font-semibold uppercase tracking-wide text-primary">
          ← All wings
        </a>
        <h1 className="page-title mt-3">{wing.name}</h1>
        <p className="lead-text mt-4">{wing.description}</p>
      </header>

      {wing.responsibilities.length ? (
        <section className="space-y-3" aria-labelledby="wing-responsibilities-title">
          <h2 id="wing-responsibilities-title" className="font-heading text-2xl tracking-wide">
            Responsibilities
          </h2>
          <ul className="stagger-in list-disc space-y-2 border-2 border-foreground bg-card p-5 pl-8">
            {wing.responsibilities.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {wing.syllabusUrl ? (
        <a
          href={wing.syllabusUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-block border-2 border-foreground bg-primary px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary"
        >
          Syllabus
        </a>
      ) : null}

      {ROSTER_GROUPS.map(({ role, heading }) => {
        const members = wing.roster.filter((entry) => entry.role === role);
        if (members.length === 0) return null;
        return (
          <section key={role} className="space-y-3" aria-label={heading}>
            <h2 className="font-heading text-2xl tracking-wide">{heading}</h2>
            <ul className="stagger-in grid gap-4 md:grid-cols-2">
              {members.map((member) => (
                <li key={member.id} className="border-2 border-foreground bg-card p-4">
                  <p className="font-semibold">{member.name}</p>
                  <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
                    Batch {member.batch ?? "—"}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {wing.roster.length === 0 ? (
        <p className="border-2 border-border bg-muted p-6" role="status">
          No roster has been published for this wing yet.
        </p>
      ) : null}
    </article>
  );
}

export function WingDetailLoadingView() {
  return (
    <div className="space-y-3" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading wing…</span>
      {[0, 1, 2].map((key) => (
        <div key={key} className="h-24 animate-pulse border-2 border-border bg-muted motion-reduce:animate-none" />
      ))}
    </div>
  );
}

export function WingDetailErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="border-2 border-destructive bg-card p-6" role="alert">
      <p className="font-semibold text-destructive">Could not load the wing: {message}</p>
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

export function WingDetailPage() {
  const { slug = "" } = useParams();
  const [state, setState] = useState<DetailState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    if (!slug) {
      setState({ kind: "error", message: "Wing not found" });
      return () => {
        active = false;
      };
    }
    setState({ kind: "loading" });
    apiGet<dto.WingDetailDto>(`/api/wings/${encodeURIComponent(slug)}`)
      .then((wing) => {
        if (active) setState({ kind: "ready", wing });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: wingsMessageFor(error, "Could not load the wing") });
      });
    return () => {
      active = false;
    };
  }, [slug, attempt]);

  return (
    <section className="space-y-8">
      {state.kind === "loading" ? <WingDetailLoadingView /> : null}
      {state.kind === "error" ? (
        <WingDetailErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
      ) : null}
      {state.kind === "ready" ? <WingDetailView wing={state.wing} /> : null}
    </section>
  );
}
