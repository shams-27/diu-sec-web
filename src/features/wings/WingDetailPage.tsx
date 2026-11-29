import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiGet } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";
import { PageHero } from "../../shared/ui/PageHero";
import { SectionTitle } from "../../shared/ui/SectionTitle";
import { wingsMessageFor } from "./WingsPage";

type DetailState =
  | { kind: "loading" }
  | { kind: "ready"; wing: dto.WingDetailDto }
  | { kind: "error"; message: string };

const GROUPS: readonly { label: string; roles: readonly dto.RosterDto["role"][] }[] = [
  { label: "Wing lead", roles: ["LEAD"] },
  { label: "Core members", roles: ["CORE"] },
  { label: "Members", roles: ["MEMBER"] },
];

/** Module 03 detail: role groups are shown only when someone occupies them. */
export function WingDetailView({ wing }: { wing: dto.WingDetailDto }) {
  return (
    <div className="space-y-10">
      <PageHero eyebrow="DIU SEC wing" title={wing.name} description={wing.description}>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/join"
            className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Join this wing
          </Link>
          {wing.syllabusUrl ? (
            <a
              href={wing.syllabusUrl}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-border bg-background px-5 py-2.5 text-sm font-semibold hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Wing syllabus ↗
            </a>
          ) : null}
        </div>
      </PageHero>

      <section aria-labelledby="duties-heading" className="space-y-4">
        <SectionTitle id="duties-heading">What this wing does</SectionTitle>
        {wing.responsibilities.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            Responsibilities will be announced soon.
          </p>
        ) : (
          <ul className="stagger-in grid gap-3 sm:grid-cols-2">
            {wing.responsibilities.map((item) => (
              <li key={item} className="rounded-xl border border-border bg-card px-4 py-3 text-sm">
                {item}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="roster-heading" className="space-y-5">
        <SectionTitle id="roster-heading">Roster</SectionTitle>
        {wing.roster.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
            This wing has no roster members yet.
          </p>
        ) : (
          GROUPS.map((group) => {
            const people = wing.roster.filter((entry) => group.roles.includes(entry.role));
            if (people.length === 0) return null;
            return (
              <div key={group.label}>
                <h3 className="text-xs font-semibold uppercase tracking-widest text-primary">{group.label}</h3>
                <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {people.map((person) => (
                    <li key={person.id} className="rounded-xl border border-border bg-card px-4 py-3">
                      <p className="font-medium">{person.name}</p>
                      {person.batch ? (
                        <p className="mt-1 text-xs text-muted-foreground">Batch {person.batch}</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })
        )}
      </section>

      <Link
        to="/wings"
        className="inline-block rounded-md border border-border px-4 py-2 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        ← All wings
      </Link>
    </div>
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

/** Module 03 detail: the slug comes from the route and the API is authoritative. */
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
